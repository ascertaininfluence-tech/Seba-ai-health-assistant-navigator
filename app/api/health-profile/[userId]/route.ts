import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

const DB_FILE = path.join(process.cwd(), "health_records.json");

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    const { userId } = await params;
    let records: any[] = [];
    if (fs.existsSync(DB_FILE)) {
      const data = fs.readFileSync(DB_FILE, "utf-8");
      records = JSON.parse(data);
    }

    const userRecords = records
      .filter((r) => r.user_id === userId)
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());

    return NextResponse.json({
      user_id: userId,
      total_checkups: userRecords.length,
      history: userRecords.map((r) => ({
        id: r.id,
        month: r.month_year,
        health_score: r.health_score,
        triage_status: r.triage_status,
        metrics: r.extracted_metrics,
        probable_conditions: r.probable_conditions,
        summary: r.monthly_summary_advice,
        created_at: r.created_at,
      })),
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
