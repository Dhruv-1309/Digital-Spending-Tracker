import { type IconProps } from './Icon';
import { Icon } from './Icon';

export function ArrowLeftIcon(props: Omit<IconProps, 'children'>) {
  return (
    <Icon {...props}>
      <path d="M19 12H5" /><path d="m12 19-7-7 7-7" />
    </Icon>
  );
}

export default ArrowLeftIcon;
