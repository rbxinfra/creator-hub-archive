import { Badge, Button, ListItem } from '@rbx/foundation-ui';

interface ListItemVerifyProps {
  title: string;
  description: string;
  buttonText: string;
  completedText: string;
  errorMessage?: string;
  isCompleted: boolean;
  isLoading: boolean;
  onVerify: () => void;
}

const ListItemVerify = ({
  title,
  description,
  buttonText,
  completedText,
  errorMessage,
  isCompleted,
  isLoading,
  onVerify,
}: ListItemVerifyProps) => {
  const trailingAction = isCompleted ? (
    <Badge variant='Success' icon='icon-regular-check' label={completedText} />
  ) : (
    <Button
      type='button'
      variant='Standard'
      size='Medium'
      icon='icon-regular-arrow-up-right-from-square'
      isLoading={isLoading}
      isDisabled={isLoading}
      onClick={onVerify}>
      {buttonText}
    </Button>
  );

  return (
    <div className='margin-top-[-4px]'>
      <ListItem
        size='Medium'
        className='!padding-x-none'
        title={title}
        description={description}
        trailing={trailingAction}
        divider='None'
        isContained
      />
      {errorMessage && (
        <p role='alert' className='padding-top-small text-body-small content-system-alert'>
          {errorMessage}
        </p>
      )}
    </div>
  );
};

export default ListItemVerify;
