export const formTemplatePaths = {
  list: () => '/form-templates',
  create: () => '/form-templates/new',
  detail: (formTemplateId: string) => `/form-templates/${formTemplateId}`,
}
