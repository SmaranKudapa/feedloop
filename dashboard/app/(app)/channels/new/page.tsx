import { ChannelForm } from '@/components/channel-form';

export default function NewChannel() {
  return (
    <div className="page stack narrow">
      <h1>New channel</h1>
      <div className="panel"><ChannelForm /></div>
    </div>
  );
}
