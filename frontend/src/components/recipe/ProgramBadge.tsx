import { Pill } from '../ui/Pill';
import { type Program, programBadgeTokens, programLabel } from '../../strings/enums';

export function ProgramBadge({ program }: { readonly program: Program }) {
  const tokens = programBadgeTokens(program);
  return (
    <Pill tone="program" bgClassName={tokens.bg} fgClassName={tokens.fg} data-program={program}>
      {programLabel(program)}
    </Pill>
  );
}
