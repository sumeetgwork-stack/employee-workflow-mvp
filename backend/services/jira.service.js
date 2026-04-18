const axios = require('axios');

class JiraService {
  constructor() {
    this.domain = process.env.JIRA_DOMAIN;
    this.email = process.env.JIRA_EMAIL;
    this.token = process.env.JIRA_API_TOKEN;

    if (!this.domain || !this.email || !this.token) {
      console.warn('⚠️ Jira Configuration missing from .env');
    }

    const auth = Buffer.from(`${this.email}:${this.token}`).toString('base64');
    
    this.client = axios.create({
      baseURL: `https://${this.domain}/rest/api/3`,
      headers: {
        'Authorization': `Basic ${auth}`,
        'Accept': 'application/json'
      }
    });
  }

  /**
   * Translates Atlassian Document Format (ADF) to plain text
   */
  _adfToText(content) {
    if (!content) return '';
    if (typeof content === 'string') return content;
    
    let text = '';
    if (Array.isArray(content)) {
      content.forEach(node => {
        text += this._adfToText(node) + ' ';
      });
    } else if (content.type === 'text') {
      text += content.text;
    } else if (content.content) {
      text += this._adfToText(content.content) + '\n';
    }
    return text.trim();
  }

  /**
   * Fetches issues assigned to the CURRENT authenticated user in Jira.
   * Note: For MVP, since we only have one API token in .env, we assume 
   * this token has access to view all tickets in the project, but we'll 
   * just fetch all unresolved issues for the demo, or filter by a specific project.
   */
  async fetchLiveTickets() {
    try {
      const jql = 'resolution = Unresolved ORDER BY priority DESC, created DESC';
      
      const response = await this.client.post('/search/jql', {
        jql: jql,
        maxResults: 20,
        fields: ['summary', 'description', 'status', 'created', 'priority', 'project']
      });
      
      return response.data.issues.map(issue => ({
        id: issue.id,
        key: issue.key,
        title: issue.fields.summary,
        description: this._adfToText(issue.fields.description),
        status: issue.fields.status.name,
        created_at: issue.fields.created,
        priority: issue.fields.priority?.name || 'Medium',
        project_id: issue.fields.project.key,
        external_link: `https://${this.domain}/browse/${issue.key}`
      }));
    } catch (error) {
      console.error('❌ Jira Fetch Error:', error.response?.data || error.message);
      return []; // Return empty array gracefully on error
    }
  }

  /**
   * Fetches a single ticket's full description for AI Breakdown
   */
  async getTicketDetails(issueIdOrKey) {
    try {
      const response = await this.client.get(`/issue/${issueIdOrKey}`);
      const issue = response.data;
      return {
        key: issue.key,
        title: issue.fields.summary,
        description: this._adfToText(issue.fields.description),
        priority: issue.fields.priority?.name || 'Medium',
      };
    } catch (error) {
       console.error(`❌ Fetch Error for Issue ${issueIdOrKey}:`, error.response?.data || error.message);
       throw error;
    }
  }
  /**
   * Creates a live ticket in Jira and optionally translates the employee email to a Jira Account ID for assignment.
   */
  async createLiveTicket({ title, description, employeeEmail }) {
    try {
      // 1. Fetch the project key dynamically (gets the first available tracking project)
      const projRes = await this.client.get('/project');
      if (!projRes.data || projRes.data.length === 0) throw new Error('No Jira projects found.');
      const projectKey = projRes.data[0].key;

      // 2. Fetch the assignable user by email (if provided)
      let accountId = null;
      if (employeeEmail) {
        try {
          const userRes = await this.client.get(`/user/search?query=${encodeURIComponent(employeeEmail)}`);
          if (userRes.data && userRes.data.length > 0) {
            accountId = userRes.data[0].accountId;
          }
        } catch (uErr) {
          console.warn(`⚠️ Could not find Jira User for email ${employeeEmail}`);
        }
      }

      // 3. Dispatch Issue Creation
      const issueData = {
        fields: {
          project: { key: projectKey },
          summary: title,
          description: {
            type: "doc",
            version: 1,
            content: [
              {
                type: "paragraph",
                content: [{ type: "text", text: description }]
              }
            ]
          },
          issuetype: { name: "Task" } // Defaulting to Task for MVP
        }
      };

      if (accountId) {
        issueData.fields.assignee = { id: accountId };
      }

      const createRes = await this.client.post('/issue', issueData);
      return createRes.data;
    } catch (error) {
      console.error('❌ Jira Create Error:', error.response?.data || error.message);
      throw error;
    }
  }
}

module.exports = new JiraService();
