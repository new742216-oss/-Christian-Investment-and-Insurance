export async function onRequestGet({ env }) {
  try {
    // Inspect existing database tables
    const tables = await env.DB.prepare(`
      SELECT name, sql
      FROM sqlite_master
      WHERE type = 'table'
      AND name NOT LIKE 'sqlite_%'
      ORDER BY name
    `).all();

    // Inspect existing database indexes
    const indexes = await env.DB.prepare(`
      SELECT name, tbl_name, sql
      FROM sqlite_master
      WHERE type = 'index'
      ORDER BY tbl_name, name
    `).all();

    // Count registered members
    const members = await env.DB.prepare(`
      SELECT COUNT(*) AS total_members
      FROM members
    `).first();

    return new Response(JSON.stringify({
      success: true,
      total_members: members.total_members,
      tables: tables.results,
      indexes: indexes.results
    }, null, 2), {
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store"
      }
    });

  } catch (error) {
    return new Response(JSON.stringify({
      success: false,
      message: error.message
    }), {
      status: 500,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store"
      }
    });
  }
}
