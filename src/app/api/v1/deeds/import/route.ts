import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/api/require-user';
import { questApi } from '@/services/quest-api';
import { deedCreateSchema } from '@/lib/schemas/deed';
import { deedInsertRowFromCreateInput } from '@/lib/deed-create-row';

const MAX_IMPORT = 500;
const INSERT_CHUNK = 100;

function parseImportBody(json: unknown): { deeds: unknown[] } | { error: string } {
  if (Array.isArray(json)) {
    return { deeds: json };
  }
  if (json != null && typeof json === 'object' && 'deeds' in json && Array.isArray((json as { deeds: unknown }).deeds)) {
    return { deeds: (json as { deeds: unknown[] }).deeds };
  }
  return { error: 'Corps attendu : { deeds: [...] } ou un tableau JSON' };
}

export async function POST(request: Request) {
  const { supabase, user, errorResponse } = await requireUser();
  if (errorResponse) return errorResponse;

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json({ error: 'JSON invalide' }, { status: 400 });
  }

  const parsedBody = parseImportBody(json);
  if ('error' in parsedBody) {
    return NextResponse.json({ error: parsedBody.error }, { status: 400 });
  }

  const { deeds } = parsedBody;
  if (deeds.length === 0) {
    return NextResponse.json({ error: 'Aucune activité à importer' }, { status: 400 });
  }
  if (deeds.length > MAX_IMPORT) {
    return NextResponse.json({ error: `Maximum ${MAX_IMPORT} activités par import` }, { status: 400 });
  }

  const rows: Record<string, unknown>[] = [];
  for (let i = 0; i < deeds.length; i++) {
    const parsed = deedCreateSchema.safeParse(deeds[i]);
    if (!parsed.success) {
      const message = parsed.error.issues[0]?.message ?? 'Validation';
      return NextResponse.json({ error: message, index: i }, { status: 400 });
    }
    rows.push(deedInsertRowFromCreateInput(user.id, parsed.data));
  }

  for (let offset = 0; offset < rows.length; offset += INSERT_CHUNK) {
    const chunk = rows.slice(offset, offset + INSERT_CHUNK);
    const result = await questApi.createDeeds(supabase, chunk);
    if (result.error) {
      return NextResponse.json({ error: result.error.message }, { status: 500 });
    }
  }

  return NextResponse.json({ imported: rows.length }, { status: 201 });
}