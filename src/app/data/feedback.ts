import type { FeedbackItem } from "../types";

import { supabase } from "./client";

export async function submitFeedback(userId: string, feedback: FeedbackItem) {
  if (!supabase) throw new Error("Supabase is not configured.");

  const { error } = await supabase.from("feedback").insert({
    user_id: userId,
    type: feedback.type,
    message: feedback.message,
    email: feedback.email || null,
    page: feedback.page || null,
    user_agent: navigator.userAgent,
  });

  if (error) throw error;
}
