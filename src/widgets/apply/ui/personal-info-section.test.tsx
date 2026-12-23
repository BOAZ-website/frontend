import { fireEvent, render, screen, within } from '@testing-library/react';

import { usePersonalInfoForm } from '@/widgets/apply/model/use-personal-info-form';

import PersonalInfoSection from './personal-info-section';

const Section = ({ showErrors = false }: { showErrors?: boolean }) => (
  <PersonalInfoSection
    formContext={usePersonalInfoForm()}
    onNext={vi.fn()}
    showErrorsOnMount={showErrors}
  />
);

const pick = (name: string, option: string) => {
  fireEvent.click(screen.getByRole('button', { name }));
  fireEvent.click(screen.getByRole('option', { name: option }));
};

describe('PersonalInfoSection 드롭다운', () => {
  it('고르기 전에는 안내 문구를, 고른 뒤에는 값을 보여 준다', () => {
    render(<Section />);

    expect(screen.getByRole('button', { name: '연도' })).toHaveTextContent('연도');
    pick('연도', '2000년');

    expect(screen.getByRole('button', { name: '연도 2000년' })).toHaveTextContent('2000년');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('키보드로 열고 골라도 버튼으로 포커스가 돌아온다', () => {
    render(<Section />);

    fireEvent.keyDown(screen.getByRole('button', { name: '학기' }), { key: 'ArrowDown' });
    const list = screen.getByRole('listbox', { name: '학기' });
    fireEvent.keyDown(within(list).getByRole('option', { name: '1학기' }), { key: 'ArrowDown' });
    fireEvent.keyDown(within(list).getByRole('option', { name: '2학기' }), { key: 'Enter' });

    expect(screen.getByRole('button', { name: '학기 2학기' })).toHaveFocus();
  });

  it('열린 동안 버튼이나 바깥을 눌러도 포커스를 옮기지 않아 click에서 한 번만 닫힌다', () => {
    render(<Section />);
    const trigger = screen.getByRole('button', { name: '학기' });

    // 닫혀 있을 때는 막지 않는다. fireEvent는 preventDefault되면 false를 돌려준다.
    expect(fireEvent.mouseDown(trigger)).toBe(true);
    fireEvent.click(trigger);
    expect(fireEvent.mouseDown(trigger)).toBe(false);
    fireEvent.click(trigger);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();

    fireEvent.click(trigger);
    const backdrop = trigger.parentElement!.previousElementSibling!;
    // pointerdown을 막으면 모바일 WebKit에서 click이 오지 않는다.
    expect(fireEvent.pointerDown(backdrop)).toBe(true);
    expect(fireEvent.mouseDown(backdrop)).toBe(false);
    fireEvent.click(backdrop);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('빈 칸은 오류 문구와 연결되고, 고르면 연결이 풀린다', () => {
    render(<Section showErrors />);

    expect(screen.getByRole('button', { name: '학년' })).toHaveAccessibleDescription(
      '필수 입력 항목입니다.'
    );
    expect(screen.getByRole('button', { name: '학년' })).toBeInvalid();
    pick('학년', '3학년');

    expect(screen.getByRole('button', { name: '학년 3학년' })).not.toHaveAccessibleDescription();
    expect(screen.getByRole('button', { name: '학년 3학년' })).toBeValid();
  });

  it('달력에 없는 날짜이면 일 칸에 이유를 알려 준다', () => {
    render(<Section showErrors />);

    pick('연도', '2000년');
    pick('월', '2월');
    pick('일', '30일');

    expect(screen.getByRole('button', { name: '일 30일' })).toHaveAccessibleDescription(
      '존재하지 않는 날짜입니다.'
    );
  });
});
