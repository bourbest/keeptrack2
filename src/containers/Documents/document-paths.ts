export const documentPaths = {
  /** A new document of `formId` for a client file. */
  create: (clientId: string, formId: string) => `/clients/${clientId}/documents/new/${formId}`,
  detail: (documentId: string) => `/documents/${documentId}`,
  /** Quick entry of `formId`, outside a client file (form shortcuts). */
  fill: (formId: string) => `/fill-form/${formId}`,
}
