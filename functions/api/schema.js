export async function onRequestGet({ env }) {
  try {
    const tableResult = await env.DB.prepare(`
      SELECT name, sql
      FROM sqlite_master
      WHERE type = 'table'
      AND name NOT LIKE 'sqlite_%'
      ORDER BY name
    `).all();

    const indexResult = await env.DB.prepare(`
      SELECT name, tbl_name, sql
      FROM sqlite_master
      WHERE type = 'index'
      ORDER BY tbl_name, name
    `).all();

    const tables = {};

    for (const table of tableResult.results) {
      const safeName = table.name.replace(/"/g, '""');

      const columns = await env.DB.prepare(
        `PRAGMA table_info("${safeName}")`
      ).all();

      const foreignKeys = await env.DB.prepare(
        `PRAGMA foreign_key_list("${safeName}")`
      ).all();

      tables[table.name] = {
        create_statement: table.sql,
        columns: columns.results,
        foreign_keys: foreignKeys.results
      };
    }

    const memberCount = await env.DB.prepare(`
      SELECT COUNT(*) AS total_members FROM members
    `).first();

    return new Response(JSON.stringify({
      success: true,
      total_members: memberCount.total_members,
      tables,
      indexes: indexResult.results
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
