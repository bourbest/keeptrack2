export const documentPaths = {
  /** A new document of `formId` for a client file. */
  create: (clientId: string, formId: string) => `/clients/${clientId}/documents/new/${formId}`,
  detail: (documentId: string) => `/documents/${documentId}`,
}
