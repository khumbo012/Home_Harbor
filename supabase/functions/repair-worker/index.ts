import { check, commit, db, endpoint, publicUrl, repairAutomationPaused, sendTwilio, windowLabel } from '../_shared/repair-server.ts';

Deno.serve(async request => {
  const supplied = request.headers.get('authorization')?.match(/^Bearer ([A-Za-z0-9_-]{32,256})$/)?.[1];
  if (!supplied) return new Response('Unauthorized', { status: 401 });
  const client = db(); const errors: string[] = [];
  try {
    const configured = Deno.env.get('REPAIR_WORKER_SECRET');
    const authorized = configured ? supplied === configured : check(await client.rpc('repair_worker_authorized', { p_secret: supplied }));
    if (!authorized) return new Response('Unauthorized', { status: 401 });
    if (await repairAutomationPaused()) return Response.json({ paused: true, processed: 0, messages: 0 });
    const jobs = check(await client.from('repair_jobs').select('id,version').lte('next_tick', new Date().toISOString()).order('next_tick').limit(100));
    for (const job of jobs) try { await commit(job.id, { type: 'tick' }, `tick:${job.version}`); } catch (e) { errors.push("Repair update failed"); }
    const messages = check(await client.rpc('claim_repair_messages'));
    for (const message of messages) {
      const p = message.payload;
      try {
        const current = check(await client.from('repair_jobs').select('state').eq('id', message.job_id).single()).state;
        const cancellation = p.cancellationId && current.cancellations.find((c: any) => c.id === p.cancellationId);
        if ((cancellation?.acknowledgedAt) || (p.role === 'vendor' && p.availability?.length && (p.assignmentId !== current.assignment?.id || !['dispatching', 'rebooking'].includes(current.status)))) {
          check(await client.from('repair_outbox').update({ status: 'sent', last_error: 'Skipped obsolete notification' }).eq('id', message.id));
          continue;
        }
        let text = `Home Harbor: ${p.text}`;
        if (p.appointment) text += `\nVisit: ${windowLabel(p.appointment, p.timezone)}`;
        if (p.availability?.length) text += '\n' + p.availability.map((w: any, i: number) => `${i + 1}. ${windowLabel(w, p.timezone)}`).join('\n');
        if (p.access) text += `\nEntry: ${p.access}`;
        if (p.token) text += `\n${publicUrl()}/repair/${p.token}`;
        const voiceUrl = p.channel === 'call' ? `${endpoint('repair-twilio')}?mode=voice&token=${p.token}` : undefined;
        const sid = await sendTwilio(p.phone, text, voiceUrl);
        check(await client.from('repair_outbox').update({ status: 'sent', provider_id: sid }).eq('id', message.id));
      } catch (error) {
        // A network timeout may happen after Twilio accepted a message; do not retry blindly.
        check(await client.from('repair_outbox').update({ status: 'unknown', last_error: 'Delivery could not be confirmed' }).eq('id', message.id));
        errors.push("Delivery could not be confirmed");
      }
    }
    return Response.json({ processed: jobs.length, messages: messages.length, errors });
  } catch (e) { console.error("Repair worker failed"); return Response.json({ error: "Repair worker failed" }, { status: 500 }); }
});
