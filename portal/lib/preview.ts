/** Admin "Client view": admins can browse the portal as a sample new client or as any real client, read-only. */
export const PREVIEW_COOKIE = 'fq_preview'
export const SAMPLE_CLIENT_ID = 'preview-sample'
export const isSampleClient = (id: string) => id === SAMPLE_CLIENT_ID
