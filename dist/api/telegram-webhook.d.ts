import { NextRequest, NextResponse } from 'next/server';

declare function POST(request: NextRequest): Promise<NextResponse>;
declare function GET(request: NextRequest): Promise<NextResponse>;

export { GET, POST };
