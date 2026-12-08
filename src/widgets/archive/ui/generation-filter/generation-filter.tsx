import type { TermOption } from '@/shared/api/archive';
import Select from '@/shared/components/select/select';

interface GenerationFilterOverlayProps {
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  options: TermOption[];
}

const GenerationFilterOverlay = ({ value, onChange, options }: GenerationFilterOverlayProps) => (
  <Select<number | undefined>
    label="기수"
    value={value}
    options={[{ label: '전체', value: undefined }, ...options]}
    onChange={onChange}
    triggerLabel={value === undefined ? '기수' : undefined}
  />
);

export default GenerationFilterOverlay;
