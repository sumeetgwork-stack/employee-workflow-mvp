require('dotenv').config({ path: '.env' });
const axios = require('axios');

async function test() {
  const domain = process.env.JIRA_DOMAIN;
  const email = process.env.JIRA_EMAIL;
  const token = process.env.JIRA_API_TOKEN;
  const auth = Buffer.from(`${email}:${token}`).toString('base64');
  
  const client = axios.create({
    baseURL: `https://${domain}/rest/api/3`,
    headers: { 'Authorization': `Basic ${auth}`, 'Accept': 'application/json', 'Content-Type': 'application/json' }
  });

  try {
    // Note: To create an issue, we need a Project ID or Key. Let's find one first.
    const projRes = await client.get('/project');
    const projectKey = projRes.data[0].key;
    console.log("Project Key:", projectKey);

    // Let's find the current user's account ID (as a test assignee)
    const userRes = await client.get(`/user/search?query=${email}`);
    const accountId = userRes.data[0]?.accountId;
    console.log("User Account ID:", accountId);

  } catch (e) {
    console.error(e.response ? e.response.data : e.message);
  }
}
test();
