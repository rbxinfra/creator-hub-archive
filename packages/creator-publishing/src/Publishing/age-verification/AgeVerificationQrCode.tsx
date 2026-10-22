import type { FunctionComponent } from 'react';
import React, { useMemo } from 'react';
import { create as createQrCode } from 'qrcode/lib/browser';

const QrErrorCorrectionLevel = 'H';
const QrModuleSize = 1;

type TAgeVerificationQrCodeProps = {
  value: string;
  label: string;
};

const AgeVerificationQrCode: FunctionComponent<TAgeVerificationQrCodeProps> = ({
  value,
  label,
}) => {
  const qrCode = useMemo(() => {
    try {
      const qr = createQrCode(value, { errorCorrectionLevel: QrErrorCorrectionLevel });
      const moduleCount = qr.modules.size;
      let pathData = '';
      for (let row = 0; row < moduleCount; row += QrModuleSize) {
        for (let col = 0; col < moduleCount; col += QrModuleSize) {
          if (qr.modules.get(row, col)) {
            pathData += `M${col} ${row}h${QrModuleSize}v${QrModuleSize}h-${QrModuleSize}z`;
          }
        }
      }
      return { moduleCount, pathData };
    } catch {
      return undefined;
    }
  }, [value]);

  if (qrCode === undefined) {
    return null;
  }

  return (
    <div className='padding-medium radius-large [background-color:#ffffff]'>
      <svg
        className='block size-[176px]'
        viewBox={`0 0 ${qrCode.moduleCount} ${qrCode.moduleCount}`}
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- inline SVG keeps the QR crisp without a data URL
        role='img'
        aria-label={label}>
        <path d={qrCode.pathData} fill='#000000' />
      </svg>
    </div>
  );
};

export default AgeVerificationQrCode;
