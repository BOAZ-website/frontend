import Select from '@/shared/components/select/select';

interface VersionSelectProps {
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
}

const VersionSelect = ({ options, value, onChange }: VersionSelectProps) => (
  <Select label="시행일" options={options} value={value} onChange={onChange} placement="below" />
);

export default VersionSelect;
