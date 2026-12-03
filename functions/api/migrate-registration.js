export async function onRequestGet({ env }) {
  return Response.json({
    migrationSecretConfigured: Boolean(env.CII_MIGRATION_SECRET),
    databaseConfigured: Boolean(env.DB)
  });
}
export async function onRequestPost({ request, env }) {
  try {
    if (!env.CII_MIGRATION_SECRET) {
      return Response.json(
        { success: false, message: "Migration secret is not configured." },
        { status: 503 }
      );
    }

    const authorization = request.headers.get("Authorization");

    if (authorization !== `Bearer ${env.CII_MIGRATION_SECRET}`) {
      return Response.json(
        { success: false, message: "Unauthorized." },
        { status: 401 }
      );
    }

    const tables = await env.DB.prepare(`
      SELECT name FROM sqlite_master
      WHERE type = 'table'
      AND name IN (
        'members',
        'members_new',
        'verification_challenges',
        'verification_challenges_new'
      )
    `).all();

    const names = new Set(tables.results.map(row => row.name));

    if (
      !names.has("members") ||
      !names.has("members_new") ||
      !names.has("verification_challenges") ||
      !names.has("verification_challenges_new")
    ) {
      return Response.json(
        { success: false, message: "Required migration tables are missing." },
        { status: 409 }
      );
    }

    const counts = await env.DB.prepare(`
      SELECT
        (SELECT COUNT(*) FROM members) AS old_members,
        (SELECT COUNT(*) FROM members_new) AS new_members,
        (SELECT COUNT(*) FROM verification_challenges) AS old_verifications,
        (SELECT COUNT(*) FROM verification_challenges_new) AS new_verifications,
        (SELECT COUNT(*) FROM member_bank_details) AS bank_details,
        (SELECT COUNT(*) FROM member_security) AS security_records,
        (SELECT COUNT(*) FROM referral_codes) AS referral_records,
        (SELECT COUNT(*) FROM wallets) AS wallets,
        (SELECT COUNT(*) FROM notifications) AS notifications,
        (SELECT COUNT(*) FROM transactions) AS transactions,
        (SELECT COUNT(*) FROM withdrawal_requests) AS withdrawals,
        (SELECT COUNT(*) FROM reading_completions) AS reading_completions
    `).first();

    if (Object.values(counts).some(value => Number(value) !== 0)) {
      return Response.json(
        {
          success: false,
          message: "Migration stopped: one or more protected tables contain records.",
          counts
        },
        { status: 409 }
      );
    }

    await env.DB.batch([
      env.DB.prepare("PRAGMA defer_foreign_keys = ON"),
      env.DB.prepare("DROP TABLE verification_challenges"),
      env.DB.prepare(
        "ALTER TABLE verification_challenges_new RENAME TO verification_challenges"
      ),
      env.DB.prepare("DROP TABLE members"),
      env.DB.prepare("ALTER TABLE members_new RENAME TO members")
    ]);

    return Response.json({
      success: true,
      message: "Registration database migration completed."
    });

  } catch (error) {
    return Response.json(
      {
        success: false,
        message: "Migration failed. Database changes were rolled back.",
        error: error.message
      },
      { status: 500 }
    );
  }
}
