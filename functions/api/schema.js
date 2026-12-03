export async function onRequestGet({ env }) {
  try {
    const result = await env.DB.prepare(`
      SELECT COUNT(*) AS total_members
      FROM members
    `).first();

    return new Response(JSON.stringify({
      success: true,
      total_members: result.total_members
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
