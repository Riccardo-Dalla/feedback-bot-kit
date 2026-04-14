import { getConfig } from './config';

export interface GitHubIssue {
  number: number;
  title: string;
  html_url: string;
  labels: { name: string }[];
}

async function githubApi(endpoint: string, options: RequestInit = {}) {
  const config = getConfig();
  const res = await fetch(`https://api.github.com${endpoint}`, {
    ...options,
    headers: {
      'Authorization': `Bearer ${config.githubToken}`,
      'Accept': 'application/vnd.github.v3+json',
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });
  return res.json();
}

export async function createGitHubIssue(
  type: string,
  description: string,
  screenshotUrl?: string,
  metadata?: Record<string, string>
): Promise<GitHubIssue> {
  const config = getConfig();
  const emoji = type === 'bug' ? '🐛' : type === 'enhancement' ? '✨' : '❓';
  const title = `[${emoji} ${type.toUpperCase()}] ${description.slice(0, 50)}${description.length > 50 ? '...' : ''}`;
  
  let body = `## ${emoji} ${type.charAt(0).toUpperCase() + type.slice(1)}\n\n${description}\n\n`;
  
  if (screenshotUrl) {
    body += `### Screenshot\n\n![Screenshot](${screenshotUrl})\n\n`;
  }
  
  if (metadata && Object.keys(metadata).length > 0) {
    body += `### Metadata\n\n`;
    for (const [key, value] of Object.entries(metadata)) {
      body += `- **${key}**: ${value}\n`;
    }
    body += '\n';
  }
  
  body += `---\n_Submitted via Feedback Bot_`;

  const result = await githubApi(`/repos/${config.githubRepo}/issues`, {
    method: 'POST',
    body: JSON.stringify({
      title,
      body,
      labels: [type, 'user-feedback'],
    }),
  });

  return result;
}

export async function listGitHubIssues(filter?: string): Promise<{ issues: GitHubIssue[]; total: number }> {
  const config = getConfig();
  const labelMap: Record<string, string> = {
    'feedback': 'user-feedback',
    'user-feedback': 'user-feedback',
  };
  const label = filter ? (labelMap[filter] || filter) : undefined;
  
  let endpoint = `/repos/${config.githubRepo}/issues?state=open&per_page=100&sort=created&direction=desc`;
  if (label) {
    endpoint += `&labels=${encodeURIComponent(label)}`;
  }
  
  const result = await githubApi(endpoint);
  
  if (!Array.isArray(result)) return { issues: [], total: 0 };
  
  const allIssues = result
    .filter((item: { pull_request?: unknown }) => !item.pull_request)
    .map((issue: GitHubIssue) => ({
      number: issue.number,
      title: issue.title,
      html_url: issue.html_url,
      labels: issue.labels,
    }));
  
  return {
    issues: allIssues.slice(0, 10),
    total: allIssues.length,
  };
}

export async function closeGitHubIssue(issueNumber: number): Promise<boolean> {
  const config = getConfig();
  try {
    await githubApi(`/repos/${config.githubRepo}/issues/${issueNumber}/comments`, {
      method: 'POST',
      body: JSON.stringify({ body: 'Closed via Feedback Bot' }),
    });
    
    const result = await githubApi(`/repos/${config.githubRepo}/issues/${issueNumber}`, {
      method: 'PATCH',
      body: JSON.stringify({ state: 'closed' }),
    });
    
    return result.state === 'closed';
  } catch {
    return false;
  }
}
