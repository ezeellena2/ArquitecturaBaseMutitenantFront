import { validationConstraints } from "@/shared/api/generated/validation";

const update = validationConstraints.UpdateFormDraftHttpRequest;
const sectionTitle = validationConstraints.FormSectionTitleHttpInput;
const question = validationConstraints.FormQuestionHttpInput;
const choice = validationConstraints.FormChoiceHttpInput;

/**
 * Topes del editor de formularios (E14, decisión 269 y `FormDraft` en el back): salen de `validationConstraints` y de las
 * cotas del dominio para que la interfaz y el servidor validen lo mismo.
 */
export const formLimits = {
  name: update.name.maxLength,
  prefix: update.prefix.maxLength,
  submitLabel: update.submitLabel.maxLength,
  offerWhen: update.offerWhen.maxLength,
  sectionTitle: sectionTitle.text.maxLength,
  questionLabel: question.label.maxLength,
  questionHelp: question.help.maxLength,
  choiceLabel: choice.label.maxLength,
  /** El contrato reserva una entrada adicional para el encabezado del bloque. */
  questions: update.questions.maxItems - 1,
  /** `FormDraft.MaxTitles` en el dominio del back. */
  titles: 40,
  choiceOptions: question.options.maxItems,
  conditions: question.visibleIf.maxItems,
  rowsMin: validationConstraints.FormRowsRange.minRows.minimum,
  rowsMax: validationConstraints.FormRowsRange.maxRows.maximum,
  /** Tope conocido del canal publicado en el perfil E19 (178). */
  whatsappRows: 10,
  /** `FormDraft.MaxMultiChoiceOptions`: WhatsApp muestra hasta 20 casillas en una pregunta de varias. */
  multiChoiceOptions: 20,
  /** `FormsTextLimits.RecordTextValue`: largo máximo configurable en preguntas de texto. */
  maxTextLength: 10000,
  /** `FormDraft.MaxDecimals`: decimales admitidos en preguntas numéricas. */
  maxDecimals: 6,
  /** Límite de archivos de WhatsApp por respuesta (E18). */
  filesPerResponse: 10,
  /** Largo máximo del nombre de una carpeta (E26). */
  folderName: validationConstraints.CreateFormFolderHttpRequest.name.maxLength,
  /** Cuántos formularios se suman o se sacan de una carpeta en un guardado (E26); al crearla rige el mismo tope. */
  folderForms: validationConstraints.UpdateFormFolderFormsHttpRequest.addFormIds.maxItems,
} as const;
