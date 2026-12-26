using UnityEngine;
namespace Windrest
{
    public static class Palette
    {
        // Sampled from Workshop, the meadow atlas and Windrest's paper map.
        public static Color Ink(int rgb,float alpha=1f) => new Color((rgb>>16&255)/255f,(rgb>>8&255)/255f,(rgb&255)/255f,alpha);
        public static readonly Color Grass=Ink(0x91ca54), Sea=Ink(0x328da0), Cap=Ink(0xe84529), Bark=Ink(0x995233),
            Cream=Ink(0xfff7d5), Night=Ink(0x28374a), Gold=Ink(0xffce24), Teal=Ink(0x126360),
            Sky=Ink(0xb4e5ff), Sundown=Ink(0xe49c92), Midnight=Ink(0x364d75),
            Sun=Ink(0xfff1cc), Sunset=Ink(0xff9554), Moon=Ink(0x9bbbff),
            Cloud=Ink(0xa5becf), DarkCloud=Ink(0x344764), Fire=Ink(0xff9725),
            Ambient=Ink(0xeffbff), Violet=Ink(0xb0bafd), Sand=Ink(0xffdecc),
            Light=Ink(0xffffff), Dark=Ink(0x0f302d), Rose=Ink(0xf0abab),
            Allow=Ink(0x4affe0), Deny=Ink(0xff4427), Ash=Ink(0x403140), Stone=Ink(0x808690);
    }
}
