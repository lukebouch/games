// What browsers send, read by the server alone. The Inbox checks each packed control, so that one bad one doesn't lose the rest.
import * as V from '../../kit/validate.ts';

export const read = V.messages({ run: { k: V.raw, t: V.aim.optional() } });
export type Input = Omit<V.Parsed<typeof read>, 't'> & { t?: number | null };
