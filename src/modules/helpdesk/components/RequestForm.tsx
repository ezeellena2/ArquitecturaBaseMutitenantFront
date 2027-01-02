import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Send } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useController, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { currentUserQueryKey, useCurrentUser } from "@/auth/useCurrentUser";
import { schemaEnums } from "@/shared/api/generated/validation";
import { apiErrorMessage, isPermissionLossError } from "@/shared/api/errorMessage";
import { applyApiErrorToForm } from "@/shared/api/formErrors";
import type { MeResponse } from "@/shared/api/types";
import { useRetryAfterOf } from "@/shared/api/useRetryAfterCountdown";
import { AssistantProposalReturn, type AssistantProposal } from "@/shared/assistant-actions";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import { useEditForm } from "@/shared/hooks/useEditForm";
import { useFileUpload } from "@/shared/hooks/useFileUpload";
import { useMountedRef } from "@/shared/hooks/useMountedRef";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import { CheckboxField } from "@/shared/ui/CheckboxField";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { FormSkeleton } from "@/shared/ui/FormSkeleton";
import { EmailText } from "@/shared/ui/format/EmailText";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { Input } from "@/shared/ui/input";
import { Picker } from "@/shared/ui/Picker";
import { Section, SectionFields } from "@/shared/ui/Section";
import { Textarea } from "@/shared/ui/textarea";
import { requestAccess } from "../access";
import {
  createHelpdeskRequest, fetchHelpdeskLimits, helpdeskLimitsQueryKey, helpdeskQueryRoot,
  requestDescriptionLimit, requestTitleLimit, sameHelpdeskOperation,
} from "../api/helpdesk";
import type { CreateHelpdeskRequest, HelpdeskLimitsResponse } from "../api/types";
import { captureBytes, captureIssue } from "../lib/captures";
import type { RequestProposal } from "../lib/requestProposal";
import { SimilarRequests } from "./SimilarRequests";
import { RequestCaptures } from "./RequestCaptures";
import { RecordingFlow, type RecordingDraft, type RecordingFlowProps } from "./RecordingFlow";
import { useRequestMedia } from "./useRequestMedia";

/** Solo el anfitrión persistente del borrador puede aportar los medios, el regreso y la revisión del video. */
export type RequestRecording = Omit<RecordingFlowProps, "available" | "children"> & {
  renderVideo: (video: Blob, remove: () => void) => ReactNode;
};

export interface RecordingHost {
  onCaptureChange: (capturing: boolean) => void;
  onDiscard: () => void;
  onSwitchOrganization?: () => void;
  hidden?: boolean;
}

interface RequestFormProps {
  proposal?: Extract<AssistantProposal<RequestProposal>, { status: "ready" }>;
  recordingHost?: RecordingHost;
  recording?: RequestRecording;
  onCancel: () => void;
  onCreated: (id: string) => void;
  reportProblem?: boolean;
  screen?: string;
  screenPath?: string;
  lastTraceId?: string;
  /** La superficie cambia de ancho por debajo del estado del borrador, igual que en la página. */
  renderPanel?: (content: ReactNode) => ReactNode;
  page?: {
    setDirty: (dirty: boolean) => void;
    setSending: (sending: boolean) => void;
    registerCancel: (cancel: (() => void) | null) => void;
    render: (body: ReactNode, actions?: ReactNode) => ReactNode;
  };
}

/** La página y el panel comparten el borrador, nunca la identidad que lo abrió ni el contenido de otra pantalla. */
export function RequestForm(props: RequestFormProps) {
  const { data: me } = useCurrentUser();
  if (!me?.activeTenantId || requestAccess(me) !== "allowed") return null;
  return <AuthorizedRequest key={JSON.stringify([me.id, me.activeTenantId, props.screenPath, props.lastTraceId])} {...props} me={me} />;
}

function AuthorizedRequest(props: RequestFormProps & { me: MeResponse }) {
  const { t } = useTranslation(["helpdeskNew", "common", "errors"]);
  const { page, me } = props;
  const limits = useQuery({
    queryKey: [...helpdeskLimitsQueryKey, me.activeTenantId, me.id],
    queryFn: ({ signal }) => fetchHelpdeskLimits(signal),
    gcTime: 0, staleTime: 0,
    meta: { silent: true, blocksView: Boolean(page), refreshesScreenOnForbidden: true },
  });
  const wait = useRetryAfterOf(limits.error);
  const media = useRequestMedia(limits.data, props.recordingHost, props.onCancel);
  if (limits.data && !isPermissionLossError(limits.error)) {
    const options = props.recording ?? media.recording;
    return <RecordingFlow {...options} available={props.recording ? limits.data.storageAvailable : media.available}>
      {video => video.state.phase === "discarded" ? null
        : <RequestDraft {...props} recording={options} limits={limits.data} video={video} videoGrantId={media.grant} />}
    </RecordingFlow>;
  }
  const body = limits.error ? <>
    <FormError message={apiErrorMessage(limits.error, t)} />
    <Button type="button" onClick={() => void limits.refetch()} disabled={wait.isRunning}>
      {wait.label ?? t("common:actions.retry")}
    </Button>
  </> : <FormSkeleton zones={3} />;
  if (page) return page.render(body);
  if (!props.renderPanel) return body;
  // Abrir una sola vez el panel, desde la carga. Una denegación sí desmonta el borrador.
  if (isPermissionLossError(limits.error)) return props.renderPanel(body);
  return <RecordingFlow {...(props.recording ?? media.recording)} available={false}>
    {() => <RequestDraft {...props} placeholder={body} />}
  </RecordingFlow>;
}

type Draft = Pick<CreateHelpdeskRequest, "type" | "title" | "description"> & { private: boolean };

function RequestDraft({ me, limits, placeholder, video, recording, recordingHost, videoGrantId, page, renderPanel,
  screen, screenPath, lastTraceId, reportProblem, onCancel, onCreated, proposal }:
  RequestFormProps & { me: MeResponse; limits?: HelpdeskLimitsResponse; placeholder?: ReactNode;
    video?: RecordingDraft; videoGrantId?: string }) {
  const { t } = useTranslation(["helpdeskNew", "common", "errors"]);
  const { phone } = useAppChrome();
  const format = useFormat();
  const client = useQueryClient();
  const mounted = useMountedRef();
  const id = useId();
  const [files, setFiles] = useState<File[]>([]);
  const [review, setReview] = useState<Draft>();
  const heading = useRef<HTMLHeadingElement>(null);
  const { form } = useEditForm<undefined, Draft>({
    read: undefined, toValues: () => proposal ? {
      type: proposal.formValues.type, title: proposal.formValues.title, description: proposal.formValues.description,
      private: proposal.formValues.visibility === "Private",
    } : { type: "Problem", title: "", description: "", private: false },
    resolver: zodResolver(z.object({
      type: z.enum(schemaEnums.HelpdeskRequestType),
      title: z.string().trim().min(1, t("requiredTitle")).max(requestTitleLimit, t("tooLong")),
      description: z.string().trim().min(1, t("requiredDescription")).max(requestDescriptionLimit, t("tooLong")),
      private: z.boolean(),
    })),
  });
  const title = useWatch({ control: form.control, name: "title" });
  const { field: kind } = useController({ control: form.control, name: "type" });
  const { field: privacy } = useController({ control: form.control, name: "private" });
  const { isDirty, errors } = form.formState;
  const upload = useFileUpload({
    files: input => input.files ?? [],
    maximumBytes: () => limits ? limits.maxCaptures * captureBytes(limits) : 0,
    sameOperation: sameHelpdeskOperation,
    send: (input, key, { signal, onProgress }) => proposal
      ? proposal.send(attempt => {
        if (!current() || signal.aborted) throw new DOMException("", "AbortError");
        return createHelpdeskRequest(input, attempt, signal, onProgress);
      })
      : createHelpdeskRequest(input, key, signal, onProgress),
  });
  const wait = useRetryAfterOf(upload.error);
  const busy = upload.isUploading;
  const capturing = video?.capturing;
  const hasVideo = video?.state.phase === "ready";
  const dirty = isDirty || files.length > 0 || hasVideo;
  const registerCancel = page?.registerCancel;
  const setDirty = page?.setDirty;
  const setSending = page?.setSending;
  useEffect(() => { setDirty?.(dirty); }, [setDirty, dirty]);
  useEffect(() => { setSending?.(busy); }, [setSending, busy]);
  useEffect(() => {
    registerCancel?.(upload.cancel);
    return () => registerCancel?.(null);
  }, [registerCancel, upload.cancel]);
  useEffect(() => { if (review) heading.current?.focus(); }, [review]);

  const { setError } = form;
  useEffect(() => {
    const error = upload.error;
    if (!error) return;
    if (isPermissionLossError(error)) {
      void client.invalidateQueries({ queryKey: currentUserQueryKey });
      return;
    }
    const handled = applyApiErrorToForm<keyof Draft | "root.files">(error, setError,
      { title: "title", description: "description", type: "type", visibility: "private", "files[]": "root.files", files: "root.files" },
      {
        "Helpdesk.Request.TooManyFiles": "root.files", "Helpdesk.Request.FileTypeNotAllowed": "root.files",
        "Helpdesk.Request.FileTooLarge": "root.files", "Helpdesk.Request.FilesUnavailable": "root.files",
      });
    if (!handled) setError("root.server", { message: apiErrorMessage(error, t) });
  }, [client, upload.error, setError, t]);

  function current() {
    const account = client.getQueryData<MeResponse>(currentUserQueryKey);
    return mounted.current && account && account.id === me.id && account.activeTenantId === me.activeTenantId
      && requestAccess(account) === "allowed";
  }

  async function submit(draft: Draft) {
    if (!limits || busy || capturing || wait.isRunning || !current()) return;
    if (hasVideo && !videoGrantId) {
      setReview(undefined);
      setError("root.video", { message: t("files.video") });
      return;
    }
    // Si cambiaron los topes durante la revisión, volvé al campo que muestra el motivo.
    if (captureIssue(files, limits)) { setReview(undefined); return; }
    if (phone && !review) { setReview(draft); return; }
    const result = await upload.start({
      type: draft.type, title: draft.title, description: draft.description,
      visibility: draft.private ? "Private" : "Shared", files, screen, screenPath, lastTraceId,
      ...(hasVideo && { videoGrantId }),
    });
    if (!current()) return;
    if (!result) { setReview(undefined); return; }
    void client.invalidateQueries({ queryKey: [...helpdeskQueryRoot, "list"] });
    onCreated(result.id);
  }

  // Solo se retira la superficie. El formulario y sus archivos permanecen en el acceso que inició la grabación.
  if (capturing || recordingHost?.hidden) return null;
  if (!limits) return renderPanel ? renderPanel(placeholder) : placeholder;
  if (isPermissionLossError(upload.error)) {
    const denied = <FormError message={apiErrorMessage(upload.error, t)} />;
    return renderPanel ? renderPanel(denied) : denied;
  }
  const organization = me.organizations.find(item => item.id === me.activeTenantId)?.name;
  const audience = <p className="text-sm text-[var(--t2)]" aria-live="polite">{t(privacy.value ? "privateAudience" : "sharedAudience")}</p>;
  const recipient = <Section title={t("recipient")}>
    <SectionFields><p className="text-sm text-[var(--t2)]">{t("includes")}</p></SectionFields>
    <DetailGrid flush phone={phone} items={[
      { key: "organization", label: t("organization"), value: organization || <EmptyValue /> },
      { key: "requester", label: t("requester"), value: me.displayName || <EmptyValue /> },
      { key: "email", label: t("email"), value: me.email ? <EmailText value={me.email} /> : <EmptyValue /> },
      ...(screen ? [{ key: "screen", label: t("screen"), value: screen }] : []),
      ...(screenPath ? [{ key: "path", label: t("path"), value: screenPath }] : []),
      ...(lastTraceId ? [{ key: "code", label: t("code"), value: t("included") }] : []),
      ...(limits.classifies === true
        ? [{ key: "classification", label: t("sortedBy"), value: t("appAi") }] : []),
    ]} />
    <SectionFields><p className="text-sm">{t("immutable")}</p></SectionFields>
  </Section>;
  const fields = <Section title={t("request")}>
    <SectionFields className="flex flex-col gap-4">
      {!reportProblem && <FormField label={t("type")} required error={errors.type?.message}>
        <Picker value={kind.value} onChange={kind.onChange} disabled={busy}
          options={[{ value: "Problem", label: t("problem") }, { value: "Improvement", label: t("improvement") }]} />
      </FormField>}
      <FormField label={t("title")} required error={errors.title?.message}>
        <Input {...form.register("title")} maxLength={requestTitleLimit} disabled={busy} />
      </FormField>
      <FormField label={t(kind.value === "Problem" ? "problemDetail" : "improvementDetail")} required error={errors.description?.message}>
        <Textarea {...form.register("description")} maxLength={requestDescriptionLimit} disabled={busy} className="min-h-32" />
      </FormField>
    </SectionFields>
  </Section>;
  const visibility = <Section title={t("privacy")}><SectionFields className="flex flex-col gap-2">
    <CheckboxField label={t("private")} checked={privacy.value} onCheckedChange={privacy.onChange}
      disabled={busy} error={errors.private?.message} />
    {audience}
  </SectionFields></Section>;
  const captures = <>
    <RequestCaptures files={files} limits={limits} panel={!page} disabled={busy}
      error={errors.root?.files?.message} onChange={next => { form.clearErrors("root.files"); setFiles(next); }} />
    {video?.state.phase === "ready" ? <div inert={busy}>
      {recording?.renderVideo(video.state.video, () => { form.clearErrors("root.video"); video.removeVideo(); })}
      {!videoGrantId && <FormError message={errors.root?.video?.message} />}
    </div> : !busy && video?.actions}
  </>;
  const similar = <SimilarRequests title={title} shared={!busy && !privacy.value} focusTitle={() => form.setFocus("title")} />;
  const editor = !page || phone ? <>{fields}{visibility}{similar}{captures}{recipient}</>
    : <div className="grid items-start gap-4 xl:grid-cols-[3fr_2fr]">
      <div className="flex min-w-0 flex-col gap-4">{fields}{similar}{captures}</div>
      <div className="flex min-w-0 flex-col gap-4">{visibility}{recipient}</div>
    </div>;
  const body = <form id={id} noValidate className="flex min-w-0 flex-col gap-4" onSubmit={form.handleSubmit(submit)}>
    {proposal && <AssistantProposalReturn disabled={busy} />}
    <FormError message={wait.label ? `${errors.root?.server?.message ?? ""} ${wait.label}` : errors.root?.server?.message} />
    {!review || hasVideo ? <div className={review ? "hidden" : "contents"} hidden={!!review}>{editor}</div> : null}
    {review && <>
      <h2 tabIndex={-1} ref={heading} className="font-semibold">{t("reviewTitle")}</h2>
      <DetailGrid items={[
        { key: "title", label: t("title"), value: review.title },
        { key: "privacy", label: t("privacy"), value: t(review.private ? "private" : "shared") },
        { key: "captures", label: t("captures"), value: files.length ? t("selected", countOf(format, files.length)) : t("noCaptures") },
        ...(hasVideo ? [{ key: "video", label: t("video.title"), value: t("video.complete") }] : []),
      ]} />
      {audience}{recipient}
    </>}
  </form>;
  const actions = <>
    <Button type="button" variant="outline" disabled={busy}
      onClick={review ? () => setReview(undefined) : onCancel}>{review ? t("edit") : t("common:actions.cancel")}</Button>
    <Button key={review ? "send" : "start"} type="submit" form={id} pending={busy} disabled={wait.isRunning}>
      {!phone && <Send aria-hidden="true" />}
      {phone && !review ? t("review") : t(page ? "send" : "sendToSupport")}
    </Button>
  </>;
  if (page) return page.render(body, actions);
  const content = <>{body}<div className="flex flex-wrap justify-end gap-2">{actions}</div></>;
  return renderPanel ? renderPanel(content) : content;
}
