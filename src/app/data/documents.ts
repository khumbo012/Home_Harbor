import { supabase } from "./client";

export async function uploadDocumentFile(userId: string, file: File, documentId: string) {
  if (!supabase) throw new Error("Supabase is not configured.");

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
  const path = `${userId}/${documentId}/${crypto.randomUUID()}-${safeName}`;
  const { error } = await supabase.storage.from("documents").upload(path, file, {
    cacheControl: "0",
    upsert: false,
  });

  if (error) throw error;
  return path;
}



export async function openDocumentFile(filePath: string, ownerId: string) {
  if (!supabase || !filePath.startsWith(ownerId + "/")) throw new Error("Document unavailable.");

  const { data, error } = await supabase.storage.from("documents").createSignedUrl(filePath, 60);
  if (error) throw error;

  if ((await supabase.auth.getSession()).data.session?.user.id !== ownerId) return;
  window.open(data.signedUrl, "_blank", "noopener,noreferrer");
}
