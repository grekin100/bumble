package com.bumble.studio

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.GraphicEq
import androidx.compose.material.icons.rounded.Headphones
import androidx.compose.material.icons.rounded.LibraryMusic
import androidx.compose.material.icons.rounded.Mic
import androidx.compose.material.icons.rounded.MusicNote
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Tune
import androidx.compose.material.icons.rounded.Waves
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.platform.LocalConfiguration

private val Ink = Color(0xFF090B12)
private val Panel = Color(0xFF121622)
private val PanelRaised = Color(0xFF1A2030)
private val Line = Color(0xFF293145)
private val Violet = Color(0xFF9B7BFF)
private val Cyan = Color(0xFF63D9E8)
private val Soft = Color(0xFF9AA5B8)
private val White = Color(0xFFF4F5FA)

private enum class StudioTab(val label: String) {
    Studio("Studio"), Sounds("Sounds"), Record("Record"), Mixer("Mixer"), Master("Master")
}

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme {
                Surface(color = Ink) {
                    BumbleApp()
                }
            }
        }
    }
}

@Composable
private fun BumbleApp() {
    var selectedTab by remember { mutableStateOf(StudioTab.Studio) }
    val isLandscape = LocalConfiguration.current.screenWidthDp > LocalConfiguration.current.screenHeightDp

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Ink)
            .windowInsetsPadding(WindowInsets.navigationBars)
    ) {
        TopBar()
        if (isLandscape) {
            Row(modifier = Modifier.weight(1f).fillMaxWidth()) {
                SideRail(selectedTab, onSelect = { selectedTab = it })
                Box(Modifier.weight(1f).fillMaxSize()) {
                    WorkspaceContent(selectedTab, landscape = true)
                }
            }
        } else {
            Box(Modifier.weight(1f).fillMaxWidth()) {
                WorkspaceContent(selectedTab, landscape = false)
            }
            BottomNavigation(selectedTab, onSelect = { selectedTab = it })
        }
    }
}

@Composable
private fun TopBar() {
    Row(
        modifier = Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 15.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(
            modifier = Modifier.size(34.dp).clip(RoundedCornerShape(11.dp)).background(Violet),
            contentAlignment = Alignment.Center
        ) {
            Icon(Icons.Rounded.Waves, contentDescription = null, tint = Ink, modifier = Modifier.size(21.dp))
        }
        Spacer(Modifier.width(10.dp))
        Column {
            Text("BUMBLE", color = White, fontSize = 18.sp, fontWeight = FontWeight.Black, letterSpacing = 2.sp)
            Text("MUSIC WORKSTATION", color = Soft, fontSize = 8.sp, letterSpacing = 1.8.sp)
        }
        Spacer(Modifier.weight(1f))
        Column(horizontalAlignment = Alignment.End) {
            Text("NEW PROJECT", color = Soft, fontSize = 9.sp, letterSpacing = 1.2.sp)
            Text("Untitled session", color = White, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
        }
    }
}

@Composable
private fun WorkspaceContent(tab: StudioTab, landscape: Boolean) {
    when (tab) {
        StudioTab.Studio -> StudioHome(landscape)
        StudioTab.Sounds -> SimpleWorkspace("SOUND LIBRARY", "Find the sound that starts everything.", Icons.Rounded.LibraryMusic, listOf("Guitars & keys", "808s & bass", "Drums & percussion", "Synths & atmosphere", "Strings & textures"))
        StudioTab.Record -> SimpleWorkspace("RECORDING", "Capture vocals, guitars and live ideas.", Icons.Rounded.Mic, listOf("Audio input setup", "Take lanes", "Monitoring", "Recording history"))
        StudioTab.Mixer -> SimpleWorkspace("MIXER", "Shape every track and balance your session.", Icons.Rounded.Tune, listOf("Track channels", "Sends & buses", "Effects rack", "Master channel"))
        StudioTab.Master -> SimpleWorkspace("MASTERING", "Prepare your finished track for release.", Icons.Rounded.Headphones, listOf("Final EQ", "Dynamics", "Limiter", "Loudness & export"))
    }
}

@Composable
private fun StudioHome(landscape: Boolean) {
    Column(
        modifier = Modifier.fillMaxSize().padding(horizontal = 18.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
            Text("YOUR CREATIVE SPACE", color = Cyan, fontSize = 9.sp, letterSpacing = 2.sp, fontWeight = FontWeight.Bold)
            Text("Make something\nthat feels.", color = White, fontSize = if (landscape) 27.sp else 30.sp, lineHeight = 34.sp, fontWeight = FontWeight.Bold)
            Text("One studio. Every sound. Your own direction.", color = Soft, fontSize = 12.sp)
        }
        if (landscape) {
            Row(Modifier.weight(1f), horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                ArrangementPanel(Modifier.weight(1.35f).fillMaxSize())
                Column(Modifier.weight(0.9f), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    CreativeDirectionCard()
                    QuickToolsCard()
                }
            }
        } else {
            CreativeDirectionCard()
            ArrangementPanel(Modifier.fillMaxWidth())
            QuickToolsCard()
        }
    }
}

@Composable
private fun CreativeDirectionCard() {
    Column(
        modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(20.dp))
            .background(Panel).border(1.dp, Line, RoundedCornerShape(20.dp)).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text("CHOOSE A STARTING FEEL", color = Soft, fontSize = 9.sp, letterSpacing = 1.5.sp, fontWeight = FontWeight.Bold)
            Spacer(Modifier.weight(1f))
            Text("EXPLORE ALL", color = Violet, fontSize = 9.sp, fontWeight = FontWeight.Bold)
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            MoodChip("HEARTFELT", "Guitar • Piano", Violet, Modifier.weight(1f))
            MoodChip("AFTER DARK", "808 • Bells", Color(0xFFFF8D75), Modifier.weight(1f))
            MoodChip("DREAMSTATE", "Pads • Keys", Cyan, Modifier.weight(1f))
        }
    }
}

@Composable
private fun MoodChip(title: String, subtitle: String, accent: Color, modifier: Modifier = Modifier) {
    Column(
        modifier = modifier.clip(RoundedCornerShape(13.dp)).background(PanelRaised).padding(10.dp),
        verticalArrangement = Arrangement.spacedBy(5.dp)
    ) {
        Box(Modifier.width(20.dp).height(3.dp).clip(CircleShape).background(accent))
        Text(title, color = White, fontSize = 8.sp, fontWeight = FontWeight.ExtraBold, maxLines = 1)
        Text(subtitle, color = Soft, fontSize = 8.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}

@Composable
private fun ArrangementPanel(modifier: Modifier = Modifier) {
    Column(
        modifier = modifier.clip(RoundedCornerShape(20.dp)).background(Panel)
            .border(1.dp, Line, RoundedCornerShape(20.dp)).padding(15.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column {
                Text("ARRANGEMENT", color = White, fontSize = 11.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.sp)
                Text("Build your song, layer by layer", color = Soft, fontSize = 9.sp)
            }
            Spacer(Modifier.weight(1f))
            Box(Modifier.clip(CircleShape).background(PanelRaised).padding(horizontal = 10.dp, vertical = 6.dp)) {
                Text("120 BPM", color = Cyan, fontSize = 9.sp, fontWeight = FontWeight.Bold)
            }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(5.dp)) {
            listOf("01", "02", "03", "04", "05", "06", "07", "08").forEach {
                Text(it, color = Soft, fontSize = 8.sp, modifier = Modifier.weight(1f))
            }
        }
        TrackLane("DRUMS", Violet, listOf(0, 1, 2, 3, 4, 5, 6))
        TrackLane("MELODY", Cyan, listOf(0, 1, 3, 4, 6))
        TrackLane("808 BASS", Color(0xFFFF9B75), listOf(0, 1, 2, 4, 5, 7))
        Row(verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.size(28.dp).clip(CircleShape).background(Violet), contentAlignment = Alignment.Center) {
                Icon(Icons.Rounded.PlayArrow, contentDescription = "Play preview", tint = Ink, modifier = Modifier.size(19.dp))
            }
            Spacer(Modifier.width(9.dp))
            Text("Arrangement preview", color = Soft, fontSize = 9.sp)
            Spacer(Modifier.weight(1f))
            Text("3 TRACKS", color = Soft, fontSize = 8.sp, letterSpacing = 1.sp)
        }
    }
}

@Composable
private fun TrackLane(name: String, accent: Color, active: List<Int>) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(5.dp)) {
        Text(name, color = Soft, fontSize = 7.sp, fontWeight = FontWeight.Bold, modifier = Modifier.width(55.dp))
        repeat(8) { index ->
            Box(
                Modifier.weight(1f).height(23.dp).clip(RoundedCornerShape(5.dp))
                    .background(if (index in active) accent.copy(alpha = 0.23f) else PanelRaised)
                    .border(1.dp, if (index in active) accent.copy(alpha = 0.6f) else Line, RoundedCornerShape(5.dp))
            ) {
                if (index in active) {
                    Box(Modifier.fillMaxWidth(0.62f).height(3.dp).align(Alignment.CenterStart).padding(start = 3.dp).clip(CircleShape).background(accent))
                }
            }
        }
    }
}

@Composable
private fun QuickToolsCard() {
    Column(
        modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(20.dp)).background(Panel)
            .border(1.dp, Line, RoundedCornerShape(20.dp)).padding(15.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Text("PICK UP WHERE YOU CREATE", color = Soft, fontSize = 9.sp, letterSpacing = 1.2.sp, fontWeight = FontWeight.Bold)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            ToolTile("Piano roll", Icons.Rounded.MusicNote, Modifier.weight(1f))
            ToolTile("Beat maker", Icons.Rounded.GraphicEq, Modifier.weight(1f))
            ToolTile("Sound design", Icons.Rounded.Waves, Modifier.weight(1f))
        }
    }
}

@Composable
private fun ToolTile(label: String, icon: androidx.compose.ui.graphics.vector.ImageVector, modifier: Modifier = Modifier) {
    Column(
        modifier = modifier.clip(RoundedCornerShape(12.dp)).background(PanelRaised).padding(vertical = 12.dp, horizontal = 7.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(7.dp)
    ) {
        Icon(icon, contentDescription = null, tint = Violet, modifier = Modifier.size(19.dp))
        Text(label, color = White, fontSize = 8.sp, maxLines = 1)
    }
}

@Composable
private fun SimpleWorkspace(title: String, subtitle: String, icon: androidx.compose.ui.graphics.vector.ImageVector, rows: List<String>) {
    Column(
        Modifier.fillMaxSize().padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Icon(icon, contentDescription = null, tint = Violet, modifier = Modifier.size(30.dp))
        Text(title, color = White, fontSize = 25.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.sp)
        Text(subtitle, color = Soft, fontSize = 13.sp)
        rows.forEachIndexed { index, label ->
            Row(
                Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(Panel)
                    .border(1.dp, Line, RoundedCornerShape(14.dp)).padding(16.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(label, color = White, fontSize = 13.sp, modifier = Modifier.weight(1f))
                Text("0${index + 1}", color = Violet, fontSize = 10.sp, fontWeight = FontWeight.Bold)
            }
        }
        Text("Workspace foundation — audio features are being built in stages.", color = Soft, fontSize = 10.sp)
    }
}

@Composable
private fun BottomNavigation(selected: StudioTab, onSelect: (StudioTab) -> Unit) {
    Row(
        Modifier.fillMaxWidth().background(Panel).padding(horizontal = 8.dp, vertical = 8.dp),
        horizontalArrangement = Arrangement.SpaceAround
    ) {
        StudioTab.values().forEach { tab ->
            val icon = when (tab) {
                StudioTab.Studio -> Icons.Rounded.Waves
                StudioTab.Sounds -> Icons.Rounded.LibraryMusic
                StudioTab.Record -> Icons.Rounded.Mic
                StudioTab.Mixer -> Icons.Rounded.Tune
                StudioTab.Master -> Icons.Rounded.Headphones
            }
            Column(
                Modifier.clip(RoundedCornerShape(12.dp)).clickable { onSelect(tab) }.padding(horizontal = 10.dp, vertical = 5.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(3.dp)
            ) {
                Icon(icon, contentDescription = tab.label, tint = if (selected == tab) Violet else Soft, modifier = Modifier.size(19.dp))
                Text(tab.label, color = if (selected == tab) White else Soft, fontSize = 8.sp, fontWeight = if (selected == tab) FontWeight.Bold else FontWeight.Normal)
            }
        }
    }
}

@Composable
private fun SideRail(selected: StudioTab, onSelect: (StudioTab) -> Unit) {
    Column(
        Modifier.width(76.dp).fillMaxSize().background(Panel).padding(vertical = 12.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        StudioTab.values().forEach { tab ->
            val icon = when (tab) {
                StudioTab.Studio -> Icons.Rounded.Waves
                StudioTab.Sounds -> Icons.Rounded.LibraryMusic
                StudioTab.Record -> Icons.Rounded.Mic
                StudioTab.Mixer -> Icons.Rounded.Tune
                StudioTab.Master -> Icons.Rounded.Headphones
            }
            Column(
                Modifier.clip(RoundedCornerShape(12.dp)).clickable { onSelect(tab) }.padding(8.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Icon(icon, contentDescription = tab.label, tint = if (selected == tab) Violet else Soft, modifier = Modifier.size(21.dp))
                Text(tab.label, color = if (selected == tab) White else Soft, fontSize = 8.sp)
            }
        }
    }
}
