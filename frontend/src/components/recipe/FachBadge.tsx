import { Pill } from '../ui/Pill';
import { type Fach, fachLabel } from '../../strings/enums';

export function FachBadge({ fach }: { readonly fach: Fach }) {
  return (
    <Pill tone="neutral" data-fach={fach}>
      {fachLabel(fach)}
    </Pill>
  );
}
