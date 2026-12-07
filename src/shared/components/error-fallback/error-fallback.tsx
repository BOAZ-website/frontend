import { useNavigate, useRouteError } from 'react-router';

import Button from '@/shared/components/button/button';
import { isChunkLoadError } from '@/shared/lib/chunk-reload';
import { ROUTE_PATH } from '@/shared/router/paths';

import { actions, body, container, message, title } from './error-fallback.css';

const ErrorFallback = () => {
  const error = useRouteError();
  const navigate = useNavigate();
  const isChunkError = isChunkLoadError(error);

  const [heading, description] = !isChunkError
    ? ['문제가 발생했습니다.', '잠시 후 다시 시도해 주세요.']
    : !navigator.onLine
      ? ['인터넷 연결을 확인해 주세요.', '연결된 뒤 새로고침해 주세요.']
      : // 새 배포 때문인지 서버 오류(503 등)인지 구분할 수 없으므로 배포를 단정하지 않는다
        ['페이지를 불러오지 못했습니다.', '새로고침해 주세요.'];

  return (
    <section className={container}>
      {/* 버튼 이름까지 함께 읽히지 않게 안내 문구만 알림 영역에 둔다 */}
      <div role="alert" className={message}>
        <h1 className={title}>{heading}</h1>
        <p className={body}>{description}</p>
      </div>
      <div className={actions}>
        <Button preset="medium-round_primary" onClick={() => window.location.reload()}>
          새로고침
        </Button>
        {!isChunkError && (
          <Button preset="small-round_outlined" onClick={() => navigate(ROUTE_PATH.HOME)}>
            홈으로
          </Button>
        )}
      </div>
    </section>
  );
};

export default ErrorFallback;
