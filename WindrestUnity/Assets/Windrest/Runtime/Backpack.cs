using System;
using System.Linq;
namespace Windrest
{
    public class Bundle
    {
        public string item;
        public int n;
        public Bundle(string item,int n){this.item=item;this.n=n;}
    }
    // Counts remain the authority. A slot array is a layout, never a second inventory.
    public sealed class Backpack
    {
        public readonly Bundle[] slots;
        public readonly int capacity;
        public readonly Contents bag;
        public readonly string id;
        public Backpack(Journey save,IslandData world,Building box=null,bool pantry=false)
        {
            id=pantry?"home":box==null?"bag":"box"+box.id;
            capacity=pantry?world.capacity.pantry:box==null?world.capacity.bag:world.capacity.chest;
            bag=pantry?save.homeStorage:box?.storage??save.bag;
            slots=new Bundle[pantry?18:12];
            var left=new Contents();left.Add(bag);
            if(save.pockets.TryGetValue(id,out var old)&&old!=null){
                for(int i=0;i<Math.Min(old.Length,slots.Length);i++){
                    var c=old[i];
                    if(c==null||c.n<1||!Contents.Keys.Contains(c.item))continue;
                    int n=Math.Min(c.n,left[c.item]);
                    if(n>0)slots[i]=new Bundle(c.item,n);
                    left[c.item]-=n;
                }
            }
            foreach(string k in Contents.Keys)if(left[k]>0)Put(k,left[k]);
            save.pockets[id]=slots;
        }
        void Put(string item,int n)
        {
            var first=Array.Find(slots,c=>c?.item==item);
            if(first!=null){first.n+=n;return;}
            int i=Array.IndexOf(slots,null);
            if(i<0){
                for(i=1;i<slots.Length;i++){
                    var match=Array.Find(slots,c=>c.item==slots[i].item);
                    if(match==slots[i])continue;
                    match.n+=slots[i].n;break;
                }
            }
            slots[i]=new Bundle(item,n);
        }
        void Sync(){
            bag.Clear();
            foreach(var c in slots)if(c!=null)bag[c.item]+=c.n;
        }
        public string Drop(int i,Backpack to,int j,bool split)
        {
            if(to==null||i<0||i>=slots.Length||j<0||j>=to.slots.Length||this==to&&i==j)return "";
            var a=slots[i];var b=to.slots[j];
            if(a==null)return "";
            bool swap=b!=null&&a.item!=b.item;
            if(swap&&split)return "请拖到空格或同类物品上";
            int n=split?(a.n+1)/2:a.n;
            int delta=n-(swap?b.n:0);
            if(to!=this&&(bag.Count-delta>capacity||to.bag.Count+delta>to.capacity))return "空间不足 · 物品已放回原处";
            if(swap){slots[i]=b;to.slots[j]=a;}
            else{
                to.slots[j]=new Bundle(a.item,n+(b?.n??0));
                if((a.n-=n)==0)slots[i]=null;
            }
            Sync();if(to!=this)to.Sync();
            return "";
        }
        public string One(int i,Backpack to){
            var a=slots[i];
            if(a==null||to==null||to==this)return "";
            if(to.bag.Count>=to.capacity)return "空间不足";
            to.Put(a.item,1);
            if(--a.n==0)slots[i]=null;
            Sync();to.Sync();return "";
        }
    }
}
