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
        (SELECT COUNT(*) FROM members) AS members,
        (SELECT COUNT(*) FROM verification_challenges) AS verifications
    `).first();

    if (counts.members !== 0 || counts.verifications !== 0) {
      return Response.json(
        {
          success: false,
          message: "Original tables are not empty. Migration stopped."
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
// CII migration deployment update
