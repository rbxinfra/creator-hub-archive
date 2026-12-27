import type { FC } from 'react';
import { useTranslation } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useGetUserById from '@modules/react-query/users/userQueries';

type AppealSentByProps = {
  userId: number;
};

const AppealSentBy: FC<AppealSentByProps> = ({ userId }) => {
  const { translateWithNamespace } = useTranslation();
  const { data: user } = useGetUserById(userId);

  if (!user?.name) {
    return null;
  }
  return (
    <>
      <span>
        {translateWithNamespace(TranslationNamespace.SafetyControls, 'Label.AppealSentBy', {
          username: user.name,
        })}
      </span>
      <span aria-hidden='true'>-</span>
    </>
  );
};

export default AppealSentBy;
