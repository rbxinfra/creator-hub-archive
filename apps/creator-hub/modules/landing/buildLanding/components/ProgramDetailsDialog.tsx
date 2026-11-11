/* oxlint-disable rbx/no-hardcoded-translation-string -- Program owners confirmed this landing page is English-only. */
import React, { useState } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import {
  clsx as cx,
  Dialog,
  DialogContent,
  DialogBody,
  DialogTitle,
  DialogFooter,
  Button,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from '@rbx/foundation-ui';
import type { ProgramDetail } from './ProgramDetails';
import styles from './ProgramDetails.module.css';

type ProgramDetailsDialogProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  details: Array<ProgramDetail>;
  applyUrl: string;
  applicationsClosed?: boolean;
};

const markdownComponents: Components = {
  a: ({ href, children, title }) => (
    <a href={href} title={title} target='_blank' rel='noopener noreferrer' className='content-link'>
      {children}
    </a>
  ),
};

export default function ProgramDetailsDialog({
  open,
  onClose,
  title,
  details,
  applyUrl,
  applicationsClosed,
}: ProgramDetailsDialogProps) {
  const dialogTitle = `${title.toUpperCase()} PROGRAM DETAILS`;
  const [activeTab, setActiveTab] = useState<string>(details[0]?.id ?? '');

  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          setActiveTab(details[0]?.id ?? '');
          onClose();
        }
      }}
      size='Large'
      isModal
      hasCloseAffordance
      closeLabel='Close'>
      <DialogContent className={styles.dialogContent}>
        <DialogBody className={cx('flex flex-col gap-medium', styles.dialogBody)}>
          <DialogTitle className='text-heading-medium margin-none'>{dialogTitle}</DialogTitle>
          <Tabs value={activeTab} onValueChange={setActiveTab} className={styles.dialogTabs}>
            <TabsList className='width-full'>
              {details.map(({ id, label }) => (
                <TabsTrigger key={id} value={id}>
                  {label}
                </TabsTrigger>
              ))}
            </TabsList>
            {details.map(({ id, details: markdown, footnote }) => (
              <TabsContent
                key={id}
                value={id}
                className={cx('padding-top-xxlarge', styles.dialogTabContent)}>
                <div className={`text-body-medium content-default ${styles.markdownContent}`}>
                  <ReactMarkdown components={markdownComponents}>{markdown}</ReactMarkdown>
                </div>
                {footnote && (
                  <span className='text-caption-medium content-default padding-top-xxlarge block'>
                    {footnote}
                  </span>
                )}
              </TabsContent>
            ))}
          </Tabs>
        </DialogBody>
        <DialogFooter className='padding-top-xxlarge'>
          {applicationsClosed ? (
            <Button variant='Emphasis' className='width-full' isDisabled>
              Applications closed
            </Button>
          ) : (
            <Button
              as='a'
              href={applyUrl}
              target='_blank'
              rel='noopener noreferrer'
              variant='Emphasis'
              className='width-full'>
              Apply
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
