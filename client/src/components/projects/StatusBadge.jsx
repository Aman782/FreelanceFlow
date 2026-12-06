import { STATUS_BY_VALUE } from '../../utils/constants.js';
import { Badge } from '../ui/Display.jsx';

export default function StatusBadge({ status }) {
  const meta = STATUS_BY_VALUE[status] ?? { label: status, tone: 'slate' };
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}
