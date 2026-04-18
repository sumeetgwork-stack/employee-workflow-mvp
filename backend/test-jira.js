require('dotenv').config();
const axios = require('axios');

async function testJira() {
  const domain = process.env.JIRA_DOMAIN;
  const email = process.env.JIRA_EMAIL;
  const token = process.env.JIRA_API_TOKEN;

  if (!domain || !email || !token) {
    console.error('Missing config:', { domain, email, token: token ? 'set' : 'not_set' });
    return;
  }

  const auth = Buffer.from(`${email}:${token}`).toString('base64');
  console.log(`Connecting to: https://${domain}/rest/api/3/search`);
  
  try {
    const jql = 'resolution = Unresolved ORDER BY priority DESC, created DESC';
    const response = await axios.post(`https://${domain}/rest/api/3/search/jql`, {
      jql: jql,
      maxResults: 20
    }, {
      headers: {
        'Authorization': `Basic ${auth}`,
        'Accept': 'application/json',
        'Content-Type': 'application/json'
      }
    });

    console.log(`Found ${response.data.issues.length} issues`);
    if(response.data.issues.length > 0) {
        console.log("First issue keys:", Object.keys(response.data.issues[0]));
        console.log("First issue fields keys:", Object.keys(response.data.issues[0].fields || {}));
    }
  } catch (error) {
    if (error.response) {
      console.error('Status:', error.response.status);
      console.error('Data:', JSON.stringify(error.response.data, null, 2));
    } else {
      console.error('Error message:', error.message);
    }
  }
}

testJira();
