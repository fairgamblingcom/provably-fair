// Compile: cc -O2 -o bjca bjca.c
// Run: ./bjca <1 = double after split, 0 = none> [1 = best of stand, hit and double for the exact cards, 0 = the table]
// Composition-dependent exact calculation of the fixed basic strategy (same table as bjsim.c), 8 decks, S17, peek,
// 3:2, double any two. Exact for every non-split hand (full card removal, hole card conditioned on no dealer blackjack).
// Splits: no resplit, each split hand valued alone from the shoe minus pair and upcard (standard SPL1 approximation).
#include <stdio.h>
#include <string.h>
#include <stdlib.h>
static int DAS, OPT;
static int s[11]; static int N; static int X; // X = rank excluded for the hole card (0 = none)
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
// dealer draws from s (no condition) until >=17 (S17). p[0..4]=17..21, p[5]=bust
static void dealer_rec(int sum,int ace,double pr,double*p){
  int tot=(ace&&sum+10<=21)?sum+10:sum;
  if(tot>=17){ if(tot>21)p[5]+=pr; else p[tot-17]+=pr; return; }
  for(int x=1;x<=10;x++) if(s[x]){ double q=pr*s[x]/N; s[x]--;N--; dealer_rec(sum+x,ace||x==1,q,p); s[x]++;N++; }
}
static int UP;
static void dealer(double*p){
  memset(p,0,6*sizeof(double));
  int den=N-(X?s[X]:0);
  for(int h=1;h<=10;h++) if(s[h]&&h!=X){ double q=(double)s[h]/den; s[h]--;N--; dealer_rec(UP+h,UP==1||h==1,q,p); s[h]++;N++; }
}
// P(next player card = x | hole card not X), shoe s
static double pdraw(int x){
  if(!X) return (double)s[x]/N;
  return (double)s[x]*(N-1-s[X]+(x==X))/((double)(N-1)*(N-s[X]));
}
static double stand_ev(int tot){
  if(tot>21) return -1;
  double p[6]; dealer(p);
  double e=p[5];
  for(int d=17;d<=21;d++){ if(tot>d)e+=p[d-17]; else if(tot<d)e-=p[d-17]; }
  return e;
}
static void tot_of(int sum,int ace,int*tot,int*soft){ if(ace&&sum+10<=21){*tot=sum+10;*soft=1;}else{*tot=sum;*soft=0;} }
// play a hand by the table; ncards, canD, pairv given
static double play(int sum,int ace,int n,int canD,int pairv,int fromSplit);
static double draw_then(int sum,int ace,int n,int canD,int fromSplit,int dbl){
  double e=0;
  for(int x=1;x<=10;x++) if(s[x]){ double q=pdraw(x); s[x]--;N--;
    int ns=sum+x, na=ace||x==1;
    if(dbl){ int t,so; tot_of(ns,na,&t,&so); e+=q*2*stand_ev(t); }
    else e+=q*play(ns,na,n+1,0,0,fromSplit);
    s[x]++;N++; }
  return e;
}
static double play(int sum,int ace,int n,int canD,int pairv,int fromSplit){
  int tot,soft; tot_of(sum,ace,&tot,&soft);
  if(tot>21) return -1;
  if(tot==21) return stand_ev(21);
  if(OPT){ double es=stand_ev(tot), eh=draw_then(sum,ace,n,0,fromSplit,0); double m=es>eh?es:eh;
    if(canD){ double ed=draw_then(sum,ace,n,0,fromSplit,1); if(ed>m)m=ed; } return m; }
  int a=act(tot,soft,UP,canD,pairv,DAS);
  if(a=='S') return stand_ev(tot);
  if(a=='D') return draw_then(sum,ace,n,0,fromSplit,1);
  return draw_then(sum,ace,n,0,fromSplit,0);
}
static double split_ev(int r){
  // one split hand: card r, then draw; aces: one card and stand
  double e=0;
  for(int x=1;x<=10;x++) if(s[x]){ double q=pdraw(x); s[x]--;N--;
    int sum=r+x, ace=(r==1||x==1);
    if(r==1){ int t,so; tot_of(sum,ace,&t,&so); e+=q*stand_ev(t); }
    else e+=q*play(sum,ace,2,DAS,0,1);
    s[x]++;N++; }
  return 2*e;
}
int main(int argc,char**argv){
  DAS=atoi(argv[1]); OPT=argc>2?atoi(argv[2]):0;
  double total=0, pbjtot=0;
  for(int i=1;i<=10;i++) s[i]=(i==10)?128:32; N=416;
  for(int u=1;u<=10;u++) for(int a=1;a<=10;a++) for(int b=a;b<=10;b++){
    double p=(double)s[u]/N; s[u]--;N--; p*=(double)s[a]/N; s[a]--;N--; p*=(double)s[b]/N; s[b]--;N--; if(a!=b)p*=2;
    UP=u; int pbj=(a==1&&b==10);
    double pdbj=0; X=0;
    if(u==1){ pdbj=(double)s[10]/N; X=10; } else if(u==10){ pdbj=(double)s[1]/N; X=1; }
    double e;
    if(pbj) e=pdbj*0+(1-pdbj)*1.5;
    else {
      double ep;
      int tot,soft; tot_of(a+b,a==1||b==1,&tot,&soft);
      int pairv=(a==b)?a:0;
      if(pairv && act(tot,soft,u,1,pairv,DAS)=='P') ep=split_ev(a);
      else ep=play(a+b,a==1||b==1,2,1,0,0);
      e=-pdbj+(1-pdbj)*ep;
    }
    total+=p*e;
    s[u]++;s[a]++;s[b]++;N+=3;
  }
  printf("OPT=%d DAS=%d noRS (SPL1 splits) RTP %.6f%%  edge %.6f%%\n",OPT,DAS,100*(1+total),-100*total);
  return 0;
}
