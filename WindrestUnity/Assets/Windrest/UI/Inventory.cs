using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UIElements;
using V=UnityEngine.UIElements.VisualElement;

namespace Windrest
{
    public sealed partial class IslandUI
    {
        sealed class Cell
        {
            public V view;
            public Backpack pack;
            public int index;
            public Bundle bundle=>pack.slots[index];
        }
        sealed class Carry : PointerManipulator
        {
            readonly IslandUI screen;
            readonly Cell from;
            public Carry(IslandUI screen,Cell source){this.screen=screen;from=source;}
            protected override void RegisterCallbacksOnTarget(){
                target.RegisterCallback<PointerDownEvent>(Begin);
                target.RegisterCallback<PointerMoveEvent>(Move);
                target.RegisterCallback<PointerUpEvent>(End);
                target.RegisterCallback<PointerCancelEvent>(Cancel);
                target.RegisterCallback<PointerCaptureOutEvent>(Lost);
            }
            protected override void UnregisterCallbacksFromTarget(){
                target.UnregisterCallback<PointerDownEvent>(Begin);
                target.UnregisterCallback<PointerMoveEvent>(Move);
                target.UnregisterCallback<PointerUpEvent>(End);
                target.UnregisterCallback<PointerCancelEvent>(Cancel);
                target.UnregisterCallback<PointerCaptureOutEvent>(Lost);
            }
            void Begin(PointerDownEvent e){
                if(screen.drag!=null||from.bundle==null||e.button!=0)return;
                screen.drag=from;screen.pointer=e.pointerId;screen.origin=e.position;
                screen.partial=e.shiftKey||screen.half;
                target.CapturePointer(e.pointerId);e.StopPropagation();
            }
            void Move(PointerMoveEvent e){
                if(screen.drag!=from||e.pointerId!=screen.pointer)return;
                screen.DragTo(e.position);e.StopPropagation();
            }
            void End(PointerUpEvent e){
                if(screen.drag!=from||e.pointerId!=screen.pointer)return;
                screen.FinishDrag(e.position);e.StopPropagation();
            }
            void Cancel(PointerCancelEvent e){if(screen.drag==from&&screen.pointer==e.pointerId)screen.Abort();}
            void Lost(PointerCaptureOutEvent e){if(screen.drag==from&&screen.pointer==e.pointerId)screen.Abort();}
        }
        Backpack bag,other;
        readonly List<Cell> cells=new List<Cell>();
        bool half,partial;
        int pointer;
        Vector2 origin;
        Cell drag,over;
        V floating;
        void Abort(){
            if(drag!=null){
                var from=drag.view;drag=null;
                from.RemoveFromClassList("dragging");
                if(from.panel!=null&&from.HasPointerCapture(pointer))from.ReleasePointer(pointer);
            }
            if(over!=null){
                over.view.RemoveFromClassList("allowed");over.view.RemoveFromClassList("denied");over=null;
            }
            if(floating!=null){floating.RemoveFromHierarchy();floating=null;}
        }
        Cell Destination(Vector2 p)=>cells.Find(c=>c.view.worldBound.Contains(p));
        void DragTo(Vector2 p){
            if(floating==null){
                if((origin-p).sqrMagnitude<25)return;
                var item=drag.bundle;
                floating=Child(dragLayer,new V{usageHints=UsageHints.DynamicTransform,pickingMode=PickingMode.Ignore},"cell floating","carried");
                Picture(floating,item.item,46);
                Text(floating,(partial?(item.n+1)/2:item.n).ToString(),"cell-count");
                drag.view.AddToClassList("dragging");
            }
            var w=dragLayer.WorldToLocal(p);
            floating.style.translate=new Translate(w.x-36,w.y-36);
            var next=Destination(p);
            if(next==over)return;
            if(over!=null){over.view.RemoveFromClassList("allowed");over.view.RemoveFromClassList("denied");}
            over=next;
            if(over==null||over==drag)return;
            bool swap=over.bundle!=null&&over.bundle.item!=drag.bundle.item;
            int delta=(partial?(drag.bundle.n+1)/2:drag.bundle.n)-(swap?over.bundle.n:0);
            bool fits=over.pack==drag.pack||(over.pack.bag.Count+delta<=over.pack.capacity&&drag.pack.bag.Count-delta<=drag.pack.capacity);
            over.view.AddToClassList(fits&&!(partial&&swap)?"allowed":"denied");
        }
        void FinishDrag(Vector2 p){
            DragTo(p);
            var src=drag;var dst=Destination(p);
            bool moved=floating!=null;string item=src.bundle.item;
            Abort();
            string reason="";
            if(moved){
                if(dst==null||dst==src)return;
                reason=src.pack.Drop(src.index,dst.pack,dst.index,partial);
            }else if(other!=null){
                if(dst!=src)return;
                reason=src.pack.One(src.index,src.pack==bag?other:bag);
            }
            if(reason!=""){Tell(reason);return;}
            Selected=item;game.InventoryChanged();Redraw();
        }
        void Grid(V parent,Backpack pack){
            bool tandem=other!=null;
            string label=pack==bag?"随身物资":pack.id=="home"?"家庭储物":"营地储物";
            var box=Block(parent,"",pack.id+"-grid");
            var head=Block(box,"row spaced");head.style.marginBottom=6;
            Text(head,label,"medium");Text(head,pack.bag.Count+" / "+pack.capacity+" 件","sea");
            V row=null;
            for(int k=0;k<pack.slots.Length;k++){
                if(k%6==0)row=Block(box,"row");
                var slot=Block(row,"cell",pack.id+"-"+k);
                if(tandem){slot.style.width=59;slot.style.height=60;}
                var cell=new Cell{index=k,pack=pack,view=slot};cells.Add(cell);
                var item=cell.bundle;
                if(item==null){Text(slot,(k+1).ToString(),"small muted");continue;}
                slot.EnableInClassList("chosen",!tandem&&item.item==Selected);
                var image=Picture(slot,item.item,tandem?34:40);
                image.style.marginBottom=tandem?8:11;
                if(!tandem){
                    var caption=Text(slot,world.names[item.item],"small");
                    caption.style.position=Position.Absolute;caption.style.bottom=0;
                    caption.style.left=3;caption.style.fontSize=12;
                }
                Text(slot,item.n.ToString(),tandem?"cell-count":"cell-count labeled");
                slot.AddManipulator(new Carry(this,cell));
            }
        }
        void DrawBag(bool chest){
            bag=new Backpack(save,world);
            other=chest?new Backpack(save,world,game.Station,save.Home):null;
            if(!chest&&bag.bag[Selected]==0)
                foreach(string k in Contents.Keys)if(bag.bag[k]>0){Selected=k;break;}
            var listing=Block(contents,"row spaced");
            listing.style.alignItems=Align.FlexStart;
            Grid(listing,bag);
            if(other!=null){
                Grid(listing,other);
            }else{
                var info=Block(listing,"box");info.style.width=262;info.style.minHeight=238;
                if(bag.bag.Count>0){
                    var top=Block(info,"row");
                    Picture(top,Selected,51);
                    Text(top,world.names[Selected]+" × "+save.bag[Selected],"medium inset");
                    Text(info,world.desc[Selected],"description");
                    var actions=Block(info,"row space");
                    if(Selected=="berry"||Selected=="meal")ActionKey(actions,"食用",Selected,"action primary");
                    ActionKey(actions,"丢弃 1 件","discard","action danger"+(actions.childCount>0?" inset":""));
                }else{
                    Picture(info,"bag",63);Text(info,"背包还是空的","medium space");
                    Text(info,"走近树木或矿石，长按 E 采集。红色果丛可以采摘野莓。","description");
                }
                var tools=Block(contents,"row space");
                Text(tools,save.upgraded?"强化工具  ×2":"随身工具","medium");
                foreach(string id in new[]{"axe","pick"}){
                    var b=ActionKey(tools,"",id,"action row inset"+(save.tool==id?" primary":""));
                    Picture(b,id,27);Text(b,world.names[id]+(save.tool==id?"  已装备":""),"small inset");
                }
            }
            var options=Block(contents,"row space");
            Text(options,chest?"拖动交换或合并   ·   轻点转移 1 件   ·   Shift 拆半":"拖动换位或合并同类物品   ·   按住 Shift 拆半","muted small grow");
            Press(options,half?"拆半中":"拆半",()=>{half=!half;Redraw();},"action"+(half?" primary":""),"split");
            Press(options,"整理",()=>{
                save.pockets.Remove(bag.id);if(other!=null)save.pockets.Remove(other.id);
                game.InventoryChanged();Redraw();game.Persist();
            },"action inset","sort");
            if(chest)StationFooter();
            else{
                var summary=Block(contents,"row space");
                Text(summary,"木材、石块和蓝晶矿可用于营地建造。","muted grow small");
                if(!save.Inside)ActionKey(summary,"营地建造   B","build","action primary");
            }
        }
    }
}
