import { getConfig } from './config';

export interface AgentTriggerPayload {
  type: 'feedback_created' | 'feedback_labeled';
  issue: {
    number: number;
    title: string;
    body: string;
    url: string;
    labels: string[];
  };
  feedback: {
    category: string;
    description: string;
    pageUrl?: string;
    screenshotUrl?: string;
  };
}

/**
 * Triggers an AI agent (e.g., Cursor, GitHub Actions) to handle feedback.
 * Set FEEDBACK_AGENT_WEBHOOK_URL to enable.
 * 
 * Example webhook endpoints:
 * - Cursor Background Agent: Your MCP server endpoint
 * - GitHub Actions: Repository dispatch webhook
 * - Custom: Any HTTP endpoint that accepts POST
 */
export async function triggerAgent(payload: AgentTriggerPayload): Promise<boolean> {
  const config = getConfig();
  
  if (!config.agentWebhookUrl) {
    return false;
  }
  
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    
    if (config.agentWebhookSecret) {
      headers['Authorization'] = `Bearer ${config.agentWebhookSecret}`;
    }
    
    const res = await fetch(config.agentWebhookUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        event: payload.type,
        ...payload,
        timestamp: new Date().toISOString(),
      }),
    });
    
    if (!res.ok) {
      console.error('Agent trigger failed:', res.status, await res.text());
      return false;
    }
    
    console.log('Agent triggered successfully');
    return true;
  } catch (err) {
    console.error('Agent trigger error:', err);
    return false;
  }
}

/**
 * Trigger GitHub Actions workflow dispatch
 */
export async function triggerGitHubAction(
  workflowId: string,
  inputs: Record<string, string>
): Promise<boolean> {
  const config = getConfig();
  
  try {
    const res = await fetch(
      `https://api.github.com/repos/${config.githubRepo}/actions/workflows/${workflowId}/dispatches`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${config.githubToken}`,
          'Accept': 'application/vnd.github.v3+json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ref: 'main',
          inputs,
        }),
      }
    );
    
    return res.ok;
  } catch {
    return false;
  }
}
