import { NextRequest, NextResponse } from 'next/server';

interface FeedbackData {
    description: string;
    category: 'bug' | 'enhancement' | 'question';
    pageUrl?: string;
    screenshot?: string;
    userAgent?: string;
}
interface CreateFeedbackResult {
    success: boolean;
    issueNumber?: number;
    issueUrl?: string;
    agentTriggered?: boolean;
    error?: string;
}
/**
 * Create a feedback submission programmatically
 */
declare function createFeedback(data: FeedbackData): Promise<CreateFeedbackResult>;
/**
 * Next.js API route handler for feedback submissions
 */
declare function POST(request: NextRequest): Promise<NextResponse>;
declare function GET(): Promise<NextResponse>;

export { type FeedbackData, GET, POST, createFeedback };
