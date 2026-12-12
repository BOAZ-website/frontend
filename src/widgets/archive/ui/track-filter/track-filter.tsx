import type { ArchiveTrack } from '@/shared/api/archive';
import AnalyzeIcon from '@/shared/assets/icons/ic_analyze.svg?react';
import EngineeringIcon from '@/shared/assets/icons/ic_engineering.svg?react';
import VisualizationIcon from '@/shared/assets/icons/ic_visualization.svg?react';
import Select from '@/shared/components/select/select';
import useIsMobile from '@/shared/hooks/use-is-mobile';
import { ANALYSIS_ALL_TERMS_LABEL } from '@/shared/utils/track-label';

import * as styles from './track-filter.css';

const TRACK_OPTIONS = [
  { label: '전체', value: undefined, Icon: null },
  { label: ANALYSIS_ALL_TERMS_LABEL, value: 'ANALYSIS', Icon: AnalyzeIcon },
  { label: '시각화', value: 'VISUALIZATION', Icon: VisualizationIcon },
  { label: '엔지니어링', value: 'ENGINEERING', Icon: EngineeringIcon },
] as const;

interface TrackFilterOverlayProps {
  value: ArchiveTrack | undefined;
  onChange: (value: ArchiveTrack | undefined) => void;
}

const TrackFilterOverlay = ({ value, onChange }: TrackFilterOverlayProps) => {
  const isMobile = useIsMobile();
  const iconSize = isMobile ? 16 : 28;
  const selected = TRACK_OPTIONS.find((option) => option.value === value) ?? TRACK_OPTIONS[0];

  return (
    <Select<ArchiveTrack | undefined>
      label="부문"
      value={value}
      onChange={onChange}
      triggerLabel={`${selected.label} 부문`}
      hideTriggerLabelOnMobile
      options={TRACK_OPTIONS.map(({ label, value, Icon }) => ({
        label,
        value,
        icon: Icon ? (
          <Icon width={iconSize} height={iconSize} className={styles.icon} aria-hidden="true" />
        ) : undefined,
      }))}
    />
  );
};

export default TrackFilterOverlay;
