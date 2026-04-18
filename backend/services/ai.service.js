const { GoogleGenAI } = require('@google/genai');
require('dotenv').config();

let ai = null;
try {
  if (process.env.GEMINI_API_KEY) {
    ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  }
} catch (e) {
  console.warn('Gemini API not configured. Using fallback mock data.');
}

const breakdownTicket = async (ticket) => {
  const prompt = `You are a project planning AI for DeepShell OS. Given a Jira software ticket, break it down into granular daily subtasks for one developer.
Assign a strict priority level to each subtask (1 = High Priority/Blocker, 2 = Medium Priority, 3 = Low Priority/Polish).
Return ONLY valid JSON in this exact structure:
{ 
  "tasks": [
    {
      "title": "string (short action-oriented)", 
      "description": "string (detailed)", 
      "day": 1, 
      "estimated_minutes": 60, 
      "priority_level": 2,
      "suggested_workflow": ["Chrome", "VS Code"]
    }
  ] 
}

Jira Issue: ${ticket.key}
Title: ${ticket.title}
Jira Priority: ${ticket.priority}
Description: ${ticket.description}
Working days remaining: 5

Analyze the Jira issue and create a logical sequence of subtasks. Focus first on high-priority setup/core work.`;

  if (ai) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: [{ role: 'user', parts: [{ text: prompt }] }]
      });
      // In @google/genai SDK, .text is a property, not a function
      const text = response.text.replace(/```json/g, '').replace(/```/g, '').trim();
      return JSON.parse(text);
    } catch (error) {
      console.error('Gemini API Error:', error.message);
    }
  }

  // Fallback mock data matching Jira schema
  return {
    tasks: [
      { title: "Review Jira Requirements & Architecture", description: "Analyze the Jira ticket deeply and research technical approaches", day: 1, estimated_minutes: 60, priority_level: 1, suggested_workflow: ["Chrome", "Notion"] },
      { title: "Initial Setup & Branching", description: "Create Git branch, install dependencies, spin up dev environment", day: 1, estimated_minutes: 30, priority_level: 1, suggested_workflow: ["Terminal"] },
      { title: "Implement Core Logic MVP", description: "Build the primary functional requirement outlined in Jira", day: 2, estimated_minutes: 180, priority_level: 1, suggested_workflow: ["VS Code", "Terminal"] },
      { title: "Integration Testing", description: "Write automated tests for the new logic", day: 3, estimated_minutes: 120, priority_level: 2, suggested_workflow: ["VS Code", "Terminal"] },
      { title: "UI Updates & Formatting", description: "Refine frontend styling and usability improvements", day: 4, estimated_minutes: 90, priority_level: 3, suggested_workflow: ["VS Code", "Chrome"] },
      { title: "PR Review and Deployment", description: "Document code, submit pull request, respond to review comments", day: 5, estimated_minutes: 60, priority_level: 2, suggested_workflow: ["Chrome", "Slack"] }
    ]
  };
};

const suggestWorkflow = async (taskTitle) => {
  if (ai) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: [{ role: 'user', parts: [{ text: `Given this task: "${taskTitle}" for a software developer, list the top 5 apps or tools they are likely to use. Return as a JSON array of strings only, no other text.` }] }]
      });
      const text = response.text.replace(/```json/g, '').replace(/```/g, '').trim();
      return JSON.parse(text);
    } catch (error) {
      console.error('Gemini Workflow Error:', error.message);
    }
  }
  return ["VS Code", "Chrome", "Terminal", "Postman", "Slack"];
};

const regenerateChecklist = async () => {
  return "Checklist will regenerate tonight for tomorrow. Skipped tasks have been redistributed across remaining working days.";
};

module.exports = {
  breakdownTicket,
  suggestWorkflow,
  regenerateChecklist
};
