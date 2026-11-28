import {STRATEGIES,COHORTS,validateConfig} from './engine.js';
export const COHORT_LABELS={all:'全體',required:'需要贊助',unrestricted:'不需贊助'};
export function cohortStats(result,key='all'){
  if(!result)return [];
  if(key==='all')return result.stats;
  if(result.cohorts)return result.cohorts[key];
  // Historical results describe one homogeneous population; retain their model version.
  const share=validateConfig(result.config).visaShare;
  if((key==='required'&&share===1)||(key==='unrestricted'&&share===0))return result.stats;
  return result.stats.map(s=>({...Object.fromEntries(Object.entries(s).map(([k,v])=>[k,typeof v==='number'?0:v])),id:s.id,winRate:null,ci:null,atsRate:null,conversion:null,visaRejectionRate:null,medianWeek:null,meanWeek:null,utility:null,weekly:Array(result.config.weeks??16).fill(null)}));
}
export const cohortPopulation=(r,key)=>cohortStats(r,key).reduce((n,s)=>n+s.n,0)/r.seasons;
export function resultCSV(plans){
  const keys=['scenario','model_version','cohort','strategy','seasons','seed','visa_share','agents_per_season','win_rate','ci95_half_width','applications_per_season','visa_rejected_per_season','visa_rejection_rate','ats_rate','interview_to_offer','median_week','mean_utility','market_fill_rate','weeks','timing_mode','mean_response_weeks','mean_successful_application_weeks','pending_people_per_season','population_median_week','referral_mode','referral_share','referrals_per_season','referral_processed_per_season','referral_overflow_rate','config_json'];
  const rows=plans.flatMap(p=>['all',...COHORTS].flatMap(key=>cohortStats(p.result,key).filter(s=>p.result.stats[s.id].n).map(s=>[p.label,p.result.version,COHORT_LABELS[key],STRATEGIES[s.id].name,p.result.seasons,p.result.config.seed,validateConfig(p.result.config).visaShare,s.n/p.result.seasons,s.winRate,s.ci,s.applications/p.result.seasons,s.visaRejected/p.result.seasons,s.applications?s.visaRejected/s.applications:null,s.atsRate,s.conversion,s.medianWeek,s.utility,p.result.fill,p.result.config.weeks??16,p.result.config.timingMode??0,s.meanResponseWeeks,s.meanApplicationWeeks,s.pendingAtEnd==null?null:s.pendingAtEnd/p.result.seasons,s.populationMedianWeek,p.result.config.referralMode??0,p.result.config.referralShare??null,s.referrals==null?null:s.referrals/p.result.seasons,s.referralProcessed==null?null:s.referralProcessed/p.result.seasons,s.referrals?(s.referrals-s.referralProcessed)/s.referrals:null,JSON.stringify(p.result.config)])));
  const quote=x=>`"${String(x??'').replaceAll('"','""')}"`;
  return '\uFEFF'+[keys,...rows].map(row=>row.map(quote).join(',')).join('\r\n');
}
