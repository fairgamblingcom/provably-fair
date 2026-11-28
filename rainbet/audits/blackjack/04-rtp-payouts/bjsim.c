// Compile: cc -O2 -o bjsim bjsim.c -lpthread -lm
// Run: ./bjsim <rounds per thread> <threads, up to 64> [seed] [output file]; it also writes joint.bin, or the named file, to the current folder
// Rainbet Blackjack basic-strategy simulation: 8 decks, fresh shoe each round, S17, 3:2, peek on A and T,
// double any two, split aces one card no RSA. 4 configs on the same cards (common random numbers):
// 0 DAS+RS4, 1 DAS no-RS, 2 noDAS+RS4, 3 noDAS no-RS.
#include <stdio.h>
#include <stdlib.h>
#include <stdint.h>
#include <string.h>
#include <math.h>
#include <pthread.h>
#define NCFG 4
#define MAXC 128
typedef struct { uint64_t s[4]; } rng_t;
static inline uint64_t rotl(uint64_t x,int k){return (x<<k)|(x>>(64-k));}
static inline uint64_t nxt(rng_t*r){uint64_t*s=r->s;uint64_t res=rotl(s[1]*5,7)*9,t=s[1]<<17;s[2]^=s[0];s[3]^=s[1];s[1]^=s[2];s[0]^=s[3];s[2]^=t;s[3]=rotl(s[3],45);return res;}
static inline uint32_t below(rng_t*r,uint32_t n){ for(;;){uint64_t x=nxt(r)>>32; uint64_t m=x*n; uint32_t l=(uint32_t)m; if(l>=n || l>=((uint32_t)(-n))%n) return (uint32_t)(m>>32);} }
typedef struct {
  rng_t r; uint8_t shoe[416]; uint8_t buf[MAXC]; int gen;
  long double sum[NCFG], sq[NCFG], dsum[NCFG], dsq[NCFG], stake[NCFG];
  uint64_t cards[NCFG][MAXC]; uint64_t n; uint64_t pp[4], t3[6];
  uint64_t joint[NCFG][9][33][4][6];
  int maxcards[NCFG];
} th_t;
static inline int card(th_t*t,int i){ while(t->gen<=i){ int rem=416-t->gen; int j=below(&t->r,rem); uint8_t c=t->shoe[j]; t->shoe[j]=t->shoe[rem-1]; t->shoe[rem-1]=c; t->buf[t->gen++]=c; } return t->buf[i]; }
static inline int val(int c){ int r=c>>2; return r>=9?10:r+1; } // card = rank*4+suit, rank 0=A..12=K
static int act(int tot,int soft,int up,int canD,int pairv,int das){
  if(pairv){ int sp=0; switch(pairv){
    case 1: sp=1; break; case 10: sp=0; break;
    case 9: sp=(up>=2&&up<=6)||up==8||up==9; break; case 8: sp=1; break;
    case 7: sp=up>=2&&up<=7; break;
    case 6: sp=das?(up>=2&&up<=6):(up>=3&&up<=6); break;
    case 5: sp=0; break; case 4: sp=das?(up==5||up==6):0; break;
    case 3: case 2: sp=das?(up>=2&&up<=7):(up>=4&&up<=7); break; }
    if(sp) return 'P'; }
  if(soft){
    if(tot>=19) return 'S';
    if(tot==18){ if(canD&&up>=3&&up<=6) return 'D'; return (up>=2&&up<=8)?'S':'H'; }
    if(tot==17){ if(canD&&up>=3&&up<=6) return 'D'; return 'H'; }
    if(tot>=15){ if(canD&&up>=4&&up<=6) return 'D'; return 'H'; }
    if(tot>=13){ if(canD&&up>=5&&up<=6) return 'D'; return 'H'; }
    return 'H'; }
  if(tot>=17) return 'S';
  if(tot>=13) return (up>=2&&up<=6)?'S':'H';
  if(tot==12) return (up>=4&&up<=6)?'S':'H';
  if(tot==11) return (canD&&up>=2&&up<=10)?'D':'H';
  if(tot==10) return (canD&&up>=2&&up<=9)?'D':'H';
  if(tot==9) return (canD&&up>=3&&up<=6)?'D':'H';
  return 'H';
}
static inline void ev(int*cs,int n,int*tot,int*soft){ int s=0,a=0; for(int i=0;i<n;i++){int v=val(cs[i]); s+=v; if(v==1)a=1;} if(a&&s+10<=21){*tot=s+10;*soft=1;}else{*tot=s;*soft=0;} }
// returns net in units of the initial bet; *used = cards consumed; *stk = total stake
static double round_cfg(th_t*t,int das,int maxh,int*used,int*stk){
  int idx=0; int c1=card(t,idx++), up=card(t,idx++), c2=card(t,idx++), hole=card(t,idx++);
  int vu=val(up), vh=val(hole), v1=val(c1), v2=val(c2);
  int dbj=(vu==1&&vh==10)||(vu==10&&vh==1), pbj=(v1==1&&v2==10)||(v1==10&&v2==1);
  *stk=1;
  if(dbj){*used=4; return pbj?0:-1;}
  if(pbj){*used=4; return 1.5;}
  int cs[4][24], n[4], bet[4], sa[4], fs[4], nh=1;
  cs[0][0]=c1; cs[0][1]=c2; n[0]=2; bet[0]=1; sa[0]=0; fs[0]=0;
  for(int h=0;h<nh;h++){
    if(n[h]==1){ cs[h][n[h]++]=card(t,idx++); if(sa[h]) continue; }
    for(;;){
      int tot,soft; ev(cs[h],n[h],&tot,&soft);
      if(tot>=21) break;
      int pairv=(n[h]==2 && val(cs[h][0])==val(cs[h][1]) && nh<maxh && !sa[h]) ? val(cs[h][0]) : 0;
      int canD = n[h]==2 && (!fs[h] || das);
      int a=act(tot,soft,vu,canD,pairv,das);
      if(a=='P'){ int k=nh++; cs[k][0]=cs[h][1]; n[k]=1; bet[k]=1; fs[k]=fs[h]=1; sa[k]=sa[h]=(pairv==1); n[h]=1;
        cs[h][n[h]++]=card(t,idx++); if(sa[h]) break; continue; }
      if(a=='D'){ bet[h]=2; cs[h][n[h]++]=card(t,idx++); break; }
      if(a=='H'){ cs[h][n[h]++]=card(t,idx++); continue; }
      break;
    }
  }
  int tots[4], alive=0, stake=0;
  for(int h=0;h<nh;h++){ int s; ev(cs[h],n[h],&tots[h],&s); if(tots[h]<=21) alive=1; stake+=bet[h]; }
  *stk=stake;
  int dt=0;
  if(alive){ int dc[24],dn=2; dc[0]=up; dc[1]=hole; int s; ev(dc,dn,&dt,&s); while(dt<17){ dc[dn++]=card(t,idx++); ev(dc,dn,&dt,&s);} }
  double net=0;
  for(int h=0;h<nh;h++){ if(tots[h]>21) net-=bet[h]; else if(dt>21||tots[h]>dt) net+=bet[h]; else if(tots[h]<dt) net-=bet[h]; }
  *used=idx; return net;
}
static int straight(int a,int b,int c){ int r[3]={a,b,c}; for(int i=0;i<3;i++)for(int j=i+1;j<3;j++) if(r[j]<r[i]){int x=r[i];r[i]=r[j];r[j]=x;}
  if(r[0]==r[1]||r[1]==r[2]) return 0; if(r[2]-r[0]==2) return 1; if(r[0]==0&&r[1]==11&&r[2]==12) return 1; return 0; }
static uint64_t NR; static int NT;
static void* run(void*arg){
  th_t*t=arg;
  for(uint64_t it=0; it<NR; it++){
    t->gen=0;
    double net[NCFG];
    for(int c=0;c<NCFG;c++){
      int used,stk; net[c]=round_cfg(t,c<2,(c%2==0)?4:2,&used,&stk);
      t->sum[c]+=net[c]; t->sq[c]+=net[c]*net[c]; t->stake[c]+=stk;
      t->cards[c][used]++; if(used>t->maxcards[c]) t->maxcards[c]=used;
      double d=net[c]-net[0]; t->dsum[c]+=d; t->dsq[c]+=d*d;
      // side bets from P1,P2,up
      int a=t->buf[0], b=t->buf[2], u=t->buf[1];
      int ra=a>>2, rb=b>>2, ru=u>>2, sa_=a&3, sb=b&3, su=u&3;
      int pp=0; if(ra==rb){ if(sa_==sb) pp=3; else if(((sa_==1||sa_==2))==((sb==1||sb==2))) pp=2; else pp=1; }
      int fl=(sa_==sb&&sb==su), tr=(ra==rb&&rb==ru), st=straight(ra,rb,ru);
      int k= tr&&fl?5: st&&fl?4: tr?3: st?2: fl?1:0;
      if(c==0){ t->pp[pp]++; t->t3[k]++; }
      int n2=(int)lround(net[c]*2)+16;
      t->joint[c][stk][n2][pp][k]++;
    }
    t->n++;
  }
  return NULL;
}
int main(int argc,char**argv){
  NR=strtoull(argv[1],0,10); NT=atoi(argv[2]); uint64_t seed=argc>3?strtoull(argv[3],0,10):12345;
  th_t*ts=calloc(NT,sizeof(th_t)); pthread_t p[64];
  for(int i=0;i<NT;i++){ uint64_t z=seed*1000+i; for(int k=0;k<4;k++){ z+=0x9e3779b97f4a7c15ULL; uint64_t x=z; x=(x^(x>>30))*0xbf58476d1ce4e5b9ULL; x=(x^(x>>27))*0x94d049bb133111ebULL; ts[i].r.s[k]=x^(x>>31);} 
    int q=0; for(int d=0;d<8;d++) for(int c=0;c<52;c++) ts[i].shoe[q++]=c; pthread_create(&p[i],0,run,&ts[i]); }
  for(int i=0;i<NT;i++) pthread_join(p[i],0);
  th_t A; memset(&A,0,sizeof A);
  for(int i=0;i<NT;i++){ th_t*t=&ts[i]; A.n+=t->n; for(int c=0;c<NCFG;c++){ A.sum[c]+=t->sum[c]; A.sq[c]+=t->sq[c]; A.dsum[c]+=t->dsum[c]; A.dsq[c]+=t->dsq[c]; A.stake[c]+=t->stake[c];
    if(t->maxcards[c]>A.maxcards[c]) A.maxcards[c]=t->maxcards[c];
    for(int k=0;k<MAXC;k++) A.cards[c][k]+=t->cards[c][k];
    for(int s=0;s<9;s++)for(int n=0;n<33;n++)for(int a=0;a<4;a++)for(int b=0;b<6;b++) A.joint[c][s][n][a][b]+=t->joint[c][s][n][a][b]; }
    for(int k=0;k<4;k++)A.pp[k]+=t->pp[k]; for(int k=0;k<6;k++)A.t3[k]+=t->t3[k]; }
  const char*nm[NCFG]={"DAS+RS4","DAS noRS","noDAS+RS4","noDAS noRS"};
  long double N=A.n; printf("rounds %llu\n",(unsigned long long)A.n);
  for(int c=0;c<NCFG;c++){ long double m=A.sum[c]/N, v=A.sq[c]/N-m*m, se=sqrtl(v/N);
    long double dm=A.dsum[c]/N, dv=A.dsq[c]/N-dm*dm, dse=sqrtl(dv/N);
    uint64_t over=0; for(int k=17;k<MAXC;k++) over+=A.cards[c][k];
    printf("%-11s RTP %.5Lf%% +-%.5Lf (95%%)  sd %.4Lf  diff_vs_cfg0 %+.5Lf%% +-%.5Lf  avgstake %.5Lf  P(>16 cards) %.6Lf%% (1 in %.0Lf) max %d\n",
      nm[c],100*(1+m),196*se,sqrtl(v),100*dm,196*dse,A.stake[c]/N,100.0L*over/N,N/(over?over:1),A.maxcards[c]); }
  printf("cards histogram cfg0/cfg1: "); for(int k=4;k<40;k++) printf("%d:%llu/%llu ",k,(unsigned long long)A.cards[0][k],(unsigned long long)A.cards[1][k]); printf("\n");
  printf("PP freq:"); for(int k=0;k<4;k++) printf(" %.6Lf",A.pp[k]/N); printf("\n21+3 freq:"); for(int k=0;k<6;k++) printf(" %.6Lf",A.t3[k]/N); printf("\n");
  FILE*f=fopen(argc>4?argv[4]:"joint.bin","wb"); fwrite(&A.n,8,1,f); fwrite(A.joint,sizeof A.joint,1,f); fclose(f);
  return 0;
}
