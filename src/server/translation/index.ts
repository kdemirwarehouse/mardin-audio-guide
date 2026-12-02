// Public API of the machine-translation workflow (T13, ADR-018). Import from "@/server/translation" only.
export {
  describeSync,
  syncMachineTranslations,
  type LocaleOutcome,
  type OutcomeKind,
  type SyncInput,
  type SyncResult,
} from "./sync";
export { countFailedTranslations, getTranslationsForAdmin, type AdminTranslationView } from "./queries";
