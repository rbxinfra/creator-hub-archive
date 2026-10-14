import { useMemo } from 'react';
import type { FieldError } from 'react-hook-form';
import { useTranslation } from '@rbx/intl';
import { Link, Typography } from '@rbx/ui';
import type { TTypographyProps } from '@rbx/ui';
import {
  SUBSCRIPTION_LEARN_MORE_PRICING_URL,
  SUBSCRIPTION_LEARN_MORE_PRODUCT_TYPES_URL,
  SUBSCRIPTION_LEARN_MORE_URL,
} from '@modules/miscellaneous/common/constants/linkConstants';
import LinkType from '../enums/LinkType';

type TTypographyVariant = NonNullable<TTypographyProps['variant']>;

type TExperienceSubscriptionSelecterHelperMessageProps = {
  error: FieldError | undefined;
};

type TLearnMoreMessageProps = {
  message: string;
  type: LinkType;
  variant?: TTypographyVariant;
};

export function LearnMoreMessage({ message, type, variant }: TLearnMoreMessageProps) {
  const { translateHTML } = useTranslation();

  const linkUrl = useMemo(() => {
    // oxlint-disable-next-line typescript/switch-exhaustiveness-check -- default
    switch (type) {
      case LinkType.Pricing:
        return SUBSCRIPTION_LEARN_MORE_PRICING_URL;
      case LinkType.ProductTypes:
        return SUBSCRIPTION_LEARN_MORE_PRODUCT_TYPES_URL;
      case LinkType.Authorization:
        return SUBSCRIPTION_LEARN_MORE_URL;
      default:
        return SUBSCRIPTION_LEARN_MORE_URL;
    }
  }, [type]);

  return (
    // oxlint-disable-next-line typescript/prefer-nullish-coalescing -- intended fallback
    <Typography variant={variant || 'subtitle2'}>
      {translateHTML(message, [
        {
          opening: 'LinkStart',
          closing: 'LinkEnd',
          content(chunks) {
            return (
              <Link href={linkUrl} target='_blank'>
                {chunks}
              </Link>
            );
          },
        },
      ])}
    </Typography>
  );
}

export function ExperieceSubscriptionStatusHelperMessage({
  error,
}: TExperienceSubscriptionSelecterHelperMessageProps) {
  const { translate } = useTranslation();

  return error && error?.message ? (
    <Typography variant='subtitle2'>{`\n${translate(error.message)}`}</Typography>
  ) : (
    <LearnMoreMessage message='Message.ProductTypeInfo' type={LinkType.ProductTypes} />
  );
}
