import {
  AlignLeft, Calculator, Calendar, Camera, CircleDot, Hash, LibraryBig, ListChecks, Mail, MapPin, Paperclip, Rows3, ToggleRight, Type,
  type LucideIcon,
} from "lucide-react";
import type { FormQuestionKind } from "../../lib/formDraft";

/** El dibujo de cada tipo de respuesta en la lista numerada de preguntas. */
export const questionKindIcons: Readonly<Record<FormQuestionKind, LucideIcon>> = {
  ShortText: Type,
  LongText: AlignLeft,
  Email: Mail,
  Number: Hash,
  Date: Calendar,
  YesNo: ToggleRight,
  Choice: CircleDot,
  MultiChoice: ListChecks,
  Catalog: LibraryBig,
  Photo: Camera,
  Document: Paperclip,
  Calculation: Calculator,
  Location: MapPin,
  Rows: Rows3,
};
