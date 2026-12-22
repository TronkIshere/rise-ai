import {changed} from '@/lib/campaign-media';
import {RiseIcon} from '@/components/ui/RiseIcon';
import {MediaSave} from '@/api/media-save';
import {MediaEditor} from './MediaEditor';
import {AlbumView} from './AlbumView';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, AlertTriangle } from 'lucide-react';
import { Link, useBeforeUnload, useBlocker, useNavigate, useParams } from 'react-router';
import { useAuth } from '@/auth/auth-context';
import { getCreatorCampaign, myOrganizations } from '@/api/creator';
import type { CampaignCategory, CampaignRequest, CampaignResponse } from '@/api/contracts';
import { Container } from '@/components/layout/Container';
import { CampaignMedia } from '@/components/ui/CampaignMedia';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { RecordPagination } from '@/components/ui/RecordPagination';
import { StatusMessage } from '@/components/ui/StatusMessage';
import { amountLabel, categoryLabel, categoryOptions } from '@/lib/campaign-display';
import { editableCampaign, localInput, toInstant, verificationState } from '@/lib/creator-display';

type Draft = Omit<CampaignRequest,'startAt'|'endAt'> & {startAt:string;endAt:string};
function initialDraft(initial?:CampaignResponse):Draft {
  return {
    organizationId:initial?.organization?.id??'', title:initial?.title??'',
    shortDescription:initial?.shortDescription??'',fullDescription:initial?.fullDescription??'',
    category:initial?.category??'COMMUNITY',beneficiaryDescription:initial?.beneficiaryDescription??'',
    beneficiaryCount:initial?.beneficiaryCount??0,targetAmount:initial?.targetAmount??0,
    minimumDonationAmount:initial?.minimumDonationAmount??1,
    startAt:localInput(initial?.startAt),endAt:localInput(initial?.endAt),
    location:initial?.location??'',problemStatement:initial?.problemStatement??'',
    solutionDescription:initial?.solutionDescription??'',impactGoals:initial?.impactGoals??'',
    currency:initial?.currency??'VND',
    budgetBreakdown:initial?.budgetBreakdown??[],
  };
}
const chapters = [
  ['creator-basics', 'Thông tin cơ bản', 'Tên, lĩnh vực, ảnh bìa'],
  ['creator-narrative', 'Câu chuyện và mục tiêu', 'Nội dung, tác động, thụ hưởng'],
  ['creator-organization', 'Thông tin tổ chức', 'Đơn vị triển khai'],
  ['creator-budget', 'Thời gian và kế hoạch', 'Tiến độ, ngân sách dự kiến'],
  ['creator-review', 'Rà soát và lưu bản nháp', 'Kiểm tra trước khi lưu'],
] as const;

function EditForm({ initial, id }: {initial?:CampaignResponse;id?:string}) {
  const navigate=useNavigate();
  const {user}=useAuth();
  const queryClient=useQueryClient();
  const [form,setForm]=useState<Draft>(()=>initialDraft(initial));
  const [session]=useState(()=>new MediaSave(initial));
  const [history,setHistory]=useState([session.original]);
  const album=history[history.length-1]!;
  const [originalDraft] = useState(() => JSON.stringify(form));
  const unsaved = changed(session.original, album) || JSON.stringify(form) !== originalDraft;
  const saved = useRef(false);
  const { state, proceed, reset } = useBlocker(({ currentLocation, nextLocation }) =>
    unsaved && !saved.current && currentLocation.pathname !== nextLocation.pathname
  );
  useEffect(() => {
    if (state !== 'blocked') return;
    if (window.confirm('Bạn có thay đổi chưa lưu. Rời trang và bỏ các thay đổi này?')) proceed();
    else reset();
  }, [state, proceed, reset]);
  useBeforeUnload(event => {
    if (unsaved && !saved.current) {
      event.preventDefault();
      event.returnValue = true;
    }
  });

  const [checking,setChecking]=useState(false);
  const [home,setHome]=useState(false);
  const [progress,setProgress]=useState({message:'',cancelable:false});
  useEffect(()=>()=>session.cancel(),[session]);
  const [orgPage,setOrgPage]=useState(0);
  const [error,setError]=useState('');
  const [chapter, setChapter] = useState(0);
  const formElement = useRef<HTMLFormElement>(null);

  function openChapter(index: number, focusTarget?: HTMLElement) {
    const target = chapters[index]?.[0];
    if (save.isPending || checking || !target) return;
    setChapter(index);
    setError('');
    requestAnimationFrame(() => {
      (focusTarget ?? formElement.current?.querySelector<HTMLElement>('#' + target + ' h2'))?.focus();
    });
  }

  function invalidField(index: number) {
    const target = chapters[index]?.[0];
    if (!target) return;
    return [...(formElement.current?.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(
      '#' + target + ' :is(input,select,textarea)',
    ) ?? [])].find(field => !field.validity.valid || (field.required && !field.value.trim()));
  }

  function advance() {
    const invalid = invalidField(chapter);
    if (invalid) {
      invalid.closest('details')?.setAttribute('open','');
      invalid.focus();
      invalid.reportValidity();
      setError('Vui lòng kiểm tra các trường bắt buộc trong chương này.');
      return;
    }
    openChapter(chapter + 1);
  }
  const organizations=useQuery({queryKey:['creator',user?.id,'orgs',orgPage],queryFn:()=>myOrganizations(orgPage)});
  const save=useMutation({
    mutationFn:(data:CampaignRequest)=>session.save(data,album,(message,cancelable=false)=>setProgress({message,cancelable})),
    onSuccess(data) {
      if (data.id) queryClient.setQueryData(['creator',user?.id,'campaign',data.id],data);
      void queryClient.invalidateQueries({queryKey:['public-campaigns']});
      void queryClient.invalidateQueries({queryKey:['campaign']});
      void queryClient.invalidateQueries({queryKey:['creator',user?.id]});
      if (data.id) {
        saved.current = true;
        navigate('/creator/campaigns/' + encodeURIComponent(data.id), { replace: true });
      }
    },
  });
  const change=<K extends keyof Draft>(key:K,value:Draft[K])=>setForm(prev=>({...prev,[key]:value}));
  const requiredText=(label:string,key:keyof Pick<Draft,'shortDescription'|'fullDescription'|'problemStatement'|'solutionDescription'|'impactGoals'|'beneficiaryDescription'>,maxLength:number,rows=3)=><div>
    <label className="mb-2 block text-sm font-semibold" htmlFor={'creator-'+key}>{label}</label>
    <textarea id={'creator-'+key} required rows={rows} maxLength={maxLength} className="w-full rounded-xl border border-border bg-surface p-3 text-sm" value={String(form[key]??'')} onChange={e=>change(key,e.target.value)}/>
  </div>;
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    if (save.isPending || checking) return;
    const quickSave = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('name') === 'save-draft';
    if (chapter !== chapters.length - 1 && !quickSave) { advance(); return; }
    for (const [index] of chapters.entries()) {
      const invalid = invalidField(index);
      if (invalid) {
        invalid.closest('details')?.setAttribute('open','');
        openChapter(index, invalid);
        setError('Vui lòng kiểm tra các trường bắt buộc trước khi lưu.');
        return;
      }
    }
    if(!form.organizationId){setError('Chọn tổ chức thuộc tài khoản của bạn.');return;}
    if(!Number.isSafeInteger(form.targetAmount)||form.targetAmount<1000||!Number.isSafeInteger(form.minimumDonationAmount)||form.minimumDonationAmount<1||form.minimumDonationAmount>form.targetAmount){setError('Mục tiêu phải từ 1.000 VND; khoản tối thiểu từ 1 VND và không vượt mục tiêu.');return;}
    if(!Number.isInteger(form.beneficiaryCount)||form.beneficiaryCount<1){setError('Số người thụ hưởng phải là số nguyên dương.');return;}
    try {
      const start=toInstant(form.startAt),end=toInstant(form.endAt);
      if(new Date(end)<=new Date(start)||new Date(end)<=new Date()){setError('Ngày kết thúc phải sau ngày bắt đầu và ở trong tương lai.');return;}
      if(form.budgetBreakdown?.length){
        const total=form.budgetBreakdown.reduce((sum,item)=>sum+item.amount,0);
        if(form.budgetBreakdown.some(item=>!item.item.trim()||!Number.isFinite(item.amount)||item.amount<=0)||Math.abs(total-form.targetAmount)>0.0001){setError('Dự toán phải có tên và số tiền dương; tổng dự toán phải đúng mục tiêu chiến dịch.');return;}
      }
      setError('');
      await save.mutateAsync({...form,startAt:start,endAt:end,currency:'VND'});
    }catch(reason){if(reason instanceof Error && reason.message==='Ngày giờ không hợp lệ.')setError(reason.message);}
  }

  return <div className="paper-studio" data-basics={chapter===0}>
    <nav className="paper-studio-chapters" aria-labelledby="creator-chapters-title">
      <div className="paper-studio-panel-heading">

        <h2 id="creator-chapters-title">Các chương</h2>
      </div>
      <ol>{chapters.map(([target, label, detail], index) => <li key={target}>
        <button type="button" aria-current={chapter === index ? 'step' : undefined} aria-controls={target} disabled={save.isPending||checking} onClick={() => openChapter(index)}><span aria-hidden="true">{index + 1}</span><span><strong>{label}</strong><small>{detail}</small></span></button>
      </li>)}</ol>
    </nav>
    <form ref={formElement} noValidate onSubmit={e=>void submit(e)} className="paper-editor-form grid gap-6">
    <div className="paper-studio-progress">
      <span>Chương {chapter + 1} / {chapters.length}</span>
      <progress className="sr-only" aria-label="Vị trí trong hồ sơ" value={chapter + 1} max={chapters.length} />
      <div className="paper-studio-progress-track" aria-hidden="true">
        {chapters.map(([target], index) => <span key={target} data-reached={index <= chapter} data-current={index === chapter} />)}
      </div>
    </div>
    <section hidden={chapter !== 0} id="creator-basics" className="grid gap-5 sm:grid-cols-2">
      <div className="paper-studio-form-heading sm:col-span-2">
        <h2 tabIndex={-1}>1. Thông tin cơ bản</h2>

      </div>
      <details className="cm-fields sm:col-span-2" open={!id}>
        <summary>Tên, khu vực và tóm tắt <span>Chỉnh sửa</span></summary>
      <div className="sm:col-span-2"><Input id="creator-title" label="Tên chiến dịch" required maxLength={200} value={form.title} onChange={e=>change('title',e.target.value)}/></div>
      <Input id="creator-location" label="Khu vực triển khai" required maxLength={255} value={form.location} onChange={e=>change('location',e.target.value)}/>
      <div className="sm:col-span-2">{requiredText('Tóm tắt', 'shortDescription',500,2)}</div>
      </details>
      <div className="cm-category"><label className="text-sm font-semibold" htmlFor="creator-category">Lĩnh vực</label>
        <select id="creator-category" className="min-h-11 w-full rounded-xl border border-border bg-surface px-3" value={form.category} onChange={e=>change('category',e.target.value as CampaignCategory)}>{categoryOptions.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select>
      </div>
      <small className="self-center" role="status">{changed(session.original,album)?'Ảnh chưa lưu':'Bản nháp'}</small>
      <MediaEditor id={id} saving={save.isPending} album={album} checking={checking} setChecking={setChecking}
        change={next=>{if(!save.isPending && next!==album)setHistory(prev=>[...prev.slice(-19),next])}}
        undo={history.length>1?()=>setHistory(prev=>prev.slice(0,-1)):undefined}/>
    </section>
    <section hidden={chapter !== 1} id="creator-narrative" className="grid gap-5 sm:grid-cols-2">
      <h2 tabIndex={-1} className="text-lg font-bold text-brand-ink sm:col-span-2">2. Câu chuyện và mục tiêu</h2>
      <div className="sm:col-span-2">{requiredText('Câu chuyện đầy đủ','fullDescription',20000,5)}</div>
      {requiredText('Vấn đề','problemStatement',5000)}
      {requiredText('Giải pháp','solutionDescription',5000)}
      <div className="sm:col-span-2">{requiredText('Mục tiêu tác động','impactGoals',5000)}</div>
      <div className="sm:col-span-2">{requiredText('Đối tượng thụ hưởng','beneficiaryDescription',2000)}</div>
      <Input id="creator-beneficiaries" label="Số người thụ hưởng dự kiến" type="number" required min={1} step={1} value={String(form.beneficiaryCount)} onChange={e=>change('beneficiaryCount',Number(e.target.value))}/>
    </section>
    <section hidden={chapter !== 2} id="creator-organization"><h2 tabIndex={-1} className="text-lg font-bold text-brand-ink">3. Thông tin tổ chức</h2>
      <label className="mt-4 mb-2 block text-sm font-semibold" htmlFor="creator-org">Tổ chức do bạn quản lý</label>
      <select id="creator-org" required value={form.organizationId} className="min-h-11 w-full rounded-xl border border-border bg-surface px-3" onChange={e=>change('organizationId',e.target.value)}>
        <option value="">Chọn tổ chức</option>
        {initial?.organization?.id && !organizations.data?.data?.some(o=>o.id===initial.organization?.id)?<option value={initial.organization.id}>{initial.organization.name} (hiện tại)</option>:null}
        {organizations.data?.data?.map(org=><option key={org.id} value={org.id} disabled={org.verificationStatus==='REJECTED'}>{org.name} — {verificationState(org.verificationStatus)}</option>)}
      </select>
      {organizations.isPending?<p className="mt-2 text-sm text-muted">Đang tải tổ chức…</p>:null}
      {organizations.isError?<p role="alert" className="mt-2 text-sm text-danger">{organizations.error.message}</p>:null}
      {organizations.isSuccess?<RecordPagination page={orgPage} pages={organizations.data.totalPages??0} onChange={setOrgPage}/>:null}
      <Link to="/creator" className="mt-2 inline-block text-xs font-semibold text-brand underline">Quản lý tổ chức / yêu cầu xác minh</Link>
    </section>
    <section hidden={chapter !== 3} id="creator-budget" className="grid gap-5 sm:grid-cols-2"><h2 tabIndex={-1} className="text-lg font-bold text-brand-ink sm:col-span-2">4. Thời gian và kế hoạch — VND mô phỏng</h2>
      <Input id="creator-target" label="Mục tiêu tài trợ (VND)" type="number" min={1000} step={1} required value={String(form.targetAmount)} onChange={e=>change('targetAmount',Number(e.target.value))}/>
      <Input id="creator-minimum" label="Khoản đóng góp tối thiểu" type="number" min={1} step={1} required value={String(form.minimumDonationAmount)} onChange={e=>change('minimumDonationAmount',Number(e.target.value))}/>
      <Input id="creator-start" label="Ngày bắt đầu" type="datetime-local" required value={form.startAt} onChange={e=>change('startAt',e.target.value)}/>
      <Input id="creator-end" label="Ngày kết thúc" type="datetime-local" required value={form.endAt} onChange={e=>change('endAt',e.target.value)}/>
      <div className="sm:col-span-2">
        <h3 className="font-bold text-brand-ink">Chi tiết dự toán (tùy chọn)</h3>
        <p className="mt-2 text-xs text-muted">Nếu nhập các hạng mục, tổng phải bằng mục tiêu. Có thể để trống và quản lý phân bổ bằng các cột mốc ở bước sau.</p>
        {form.budgetBreakdown?.map((item,i)=><div key={i} className="mt-3 grid items-end gap-3 sm:grid-cols-[1fr_190px_auto]">
          <Input id={'budget-item-'+i} label={'Hạng mục '+(i+1)} maxLength={200} required value={item.item} onChange={e=>change('budgetBreakdown',form.budgetBreakdown!.map((x,j)=>j===i?{...x,item:e.target.value}:x))}/>
          <Input id={'budget-amount-'+i} label="Số tiền" type="number" min="1" step="1" required value={String(item.amount)} onChange={e=>change('budgetBreakdown',form.budgetBreakdown!.map((x,j)=>j===i?{...x,amount:Number(e.target.value)}:x))}/>
          <Button type="button" variant="outline" onClick={()=>change('budgetBreakdown',form.budgetBreakdown!.filter((_,j)=>i!==j))}>Xóa</Button>
        </div>)}
        <div className="mt-4"><Button type="button" variant="outline" onClick={()=>change('budgetBreakdown',[...(form.budgetBreakdown??[]),{item:'',amount:0}])} disabled={(form.budgetBreakdown?.length??0)>=50}>+ Hạng mục</Button></div>
      </div>
    </section>
    <section hidden={chapter !== 4} id="creator-review">
    <h2 tabIndex={-1}>5. Rà soát và lưu bản nháp</h2>
    <dl className="paper-studio-review"><dt>Tên chiến dịch</dt><dd>{form.title.trim() || "Chưa nhập"}</dd><dt>Khu vực triển khai</dt><dd>{form.location.trim() || "Chưa nhập"}</dd><dt>Mục tiêu mô phỏng</dt><dd>{form.targetAmount > 0 ? amountLabel(form.targetAmount, "VND") : "Chưa nhập"}</dd></dl>
    <p>Lưu chỉ tạo bản nháp, chưa công bố chiến dịch. Sau khi hoàn tất các cột mốc và thông tin tổ chức, bạn gửi xét duyệt từ trang Quản lý. Khi được Admin phê duyệt, hãy công bố chiến dịch để bắt đầu cột mốc.</p>
    </section>
    <div className="paper-studio-actions">
      {progress.message&&<p role="status">{progress.message} {progress.cancelable&&<button type="button" onClick={()=>session.cancel()}>Hủy tải</button>}</p>}
      {error && <p role="alert" className="text-danger">{error}</p>}
      {save.isError && <p role="alert" className="text-danger">{save.error.message}</p>}
      <div>
        {chapter > 0 && <Button type="button" variant="outline" disabled={save.isPending||checking} onClick={() => openChapter(chapter - 1)}><ArrowLeft size={17} aria-hidden="true" /> Chương trước</Button>}
        <Button type="submit" disabled={checking} loading={save.isPending}>
          {chapter === chapters.length - 1 ? <><RiseIcon name="signed" size={20}/> Lưu bản nháp</> : <>Tiếp theo <ArrowRight size={17} aria-hidden="true" /></>}
        </Button>
      </div>
    </div>
    </form>
    <aside className="paper-studio-preview" aria-labelledby="creator-preview-title">
      <div className="paper-studio-panel-heading paper-studio-preview-heading">
        <RiseIcon name="request" size={32}/>
        <div>
          <p>Xem trước chiến dịch</p>
          <h2 tabIndex={-1} id="creator-preview-title">Thẻ chiến dịch</h2>
        </div>
      </div>
      <div className="cm-tabs"><button type="button" aria-pressed={!home} onClick={()=>setHome(false)}>Khám phá</button><button type="button" aria-pressed={home} onClick={()=>setHome(true)}>Trang chủ</button></div>
      <div className="paper-preview-entry" data-home={home}>
        <div className="paper-preview-cover">
          <CampaignMedia fallback={<div className="cm-placeholder"><RiseIcon name="uploadImage" size={42}/>{album.cover?'Chưa hiển thị được ảnh':'Chưa có ảnh bìa'}</div>} campaignId={id} photo={album.cover} alt="Ảnh bìa chiến dịch" />
          {album.cover && <small>Ảnh bìa · Xem trước</small>}
        </div>
        <div className="paper-preview-copy">
          <div className="cm-meta"><b>{categoryLabel(form.category)}</b><small>{form.location}</small></div>
          <h3>{form.title.trim() || 'Tên chiến dịch'}</h3>
          <p>{form.shortDescription.trim() || 'Tóm tắt sẽ xuất hiện khi bạn nhập nội dung.'}</p>
          <dl><div><dt>Mục tiêu mô phỏng</dt><dd>{form.targetAmount > 0 ? amountLabel(form.targetAmount, 'VND') : 'Chưa nhập'}</dd></div></dl>
        </div>
      </div>
      <p>Thẻ xem trước chưa được công bố.</p>
      <AlbumView id={id} album={album} preview={form}/>
    </aside>
  </div>;
}
export function CreatorCampaignEditorPage() {
  const {id}=useParams();
  const {user}=useAuth();
  const campaign=useQuery({queryKey:['creator',user?.id,'campaign',id],queryFn:()=>getCreatorCampaign(id!),enabled:Boolean(id)});
  const owned=!!id && campaign.data?.creatorId===user?.id;
  return <div className="rise-deep-page deep-creator-editor cm-studio">
    <header className="paper-concept-banner paper-studio-banner">
      <div>
        <Link to={id ? '/creator/campaigns/' + encodeURIComponent(id) : '/creator'}><ArrowLeft size={17} aria-hidden="true" /> Quay lại</Link>
        <h1>{id ? 'Chỉnh sửa' : 'Khởi tạo'} <em>chiến dịch</em></h1>
        <a className="cm-jump" href="#creator-preview-title">Xem trước thẻ ↓</a>
      </div>
      <svg className="paper-studio-paper-edge" viewBox="0 0 1440 44" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <path d="M0 21C155 5 206 38 331 25c110-11 198-24 310-9 119 16 179 19 298 6 119-13 173-15 271 0 87 13 154 7 230-6v28H0Z" />
      </svg>
    </header>
    <Container className="deep-inner py-10 sm:py-14">
    {id&&campaign.isPending?<div className="mt-6"><StatusMessage title="Đang tải bản nháp…"/></div>:null}
    {id&&campaign.isError?<div className="mt-6"><StatusMessage error title="Không tải được chiến dịch" detail={campaign.error.message}/></div>:null}
    {id&&campaign.isSuccess&&!owned?<div className="mt-6"><StatusMessage error title="Không phải chiến dịch bạn quản lý"/></div>:null}
    {id&&campaign.isSuccess&&owned&&!editableCampaign(campaign.data.campaignStatus)?<div className="mt-6 flex items-start gap-3 rounded-xl bg-soft-sand p-5 text-sm text-warning"><AlertTriangle size={20} aria-hidden="true"/> Chỉ có thể chỉnh sửa khi chiến dịch là bản nháp hoặc bị từ chối và cần điều chỉnh. Các chiến dịch đã gửi duyệt hoặc công bố được bảo toàn theo quy định của Backend.</div>:null}
    {(!id || (campaign.isSuccess&&owned&&editableCampaign(campaign.data.campaignStatus)))?<EditForm key={id??'new'} id={id} initial={campaign.data}/>:null}
    </Container>
  </div>;
}
