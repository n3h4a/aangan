import {ArrowLeftRight,Check,Phone} from "lucide-react";
import {type Task,type Day} from "../../family";
import {type Live} from "../../live";
import {Modal} from "../../components/ui/Modal";
import {Updates} from "../../components/feedback/Updates";
import {type Plan} from "../../features/tasks/plan";
import {type Translate} from "../../locales";
export function Inbox({live,home,plan,day,L,offline,close,show}:{live:Live|undefined;home:Live["home"];plan:Plan;day:Day;L:Translate;offline:boolean;close:()=>void;show:(t:Task)=>void}){
const {waiting,request}=plan;
return (
        <Modal title={L("notifications")} onClose={close}>
          {live && home ? (
            <div className="inbox">
              <div className="row spread">
                <b>
                  {home.unread.length} {L("unread")}
                </b>
                {!!home.unread.length && (
                  <button
                    className="link"
                    disabled={offline}
                    onClick={() => live.save("inbox/ack", { ids: home.unread })}
                  >
                    {L("markAllAsRead")}
                  </button>
                )}
              </div>
              {!home.ids.length && (
                <p>{L("noUpdatesYet")}</p>
              )}
              {home.ids.map((id, i) => (
                <div className="line" key={id}>
                  <Updates items={[day.entries[i]]} />
                  {home.unread.includes(id) && (
                    <button
                      className="link"
                      disabled={offline}
                      onClick={() => live.save("inbox/ack", { ids: [id] })}
                    >
                      <Check size={15} />
                      {L("markRead")}
                    </button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <>
              {!waiting.length && !(request && !request.owner) && (
                <p>No pending requests for you.</p>
              )}
              {waiting.map((t) => (
                <button className="member" key={t.id} onClick={() => show(t)}>
                  <ArrowLeftRight />
                  {t.owner} needs help with “{t.title}”
                </button>
              ))}
              {request && !request.owner && (
                <button className="member" onClick={() => show(request)}>
                  <Phone />
                  Ma asked for a call
                </button>
              )}
              <Updates items={day.entries.slice(0, 3)} />
            </>
          )}
        </Modal>
);
}
