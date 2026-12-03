export async function onRequestGet({ env }) {
  try {
    const result = await env.DB.prepare(`
      SELECT name, sql
      FROM sqlite_master
      WHERE type = 'table'
      AND name NOT LIKE 'sqlite_%'
      ORDER BY name
    `).all();

    return new Response(JSON.stringify({
      success: true,
      tables: result.results
    }, null, 2), {
      headers: {
        "Content-Type": "application/json"
      }
    });

  } catch (error) {
    return new Response(JSON.stringify({
      success: false,
      message: error.message
    }), {
      status: 500,
      headers: {
        "Content-Type": "application/json"
      }
    });
  }
}
