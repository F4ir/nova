# Auto-elevate to admin
if(!([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)){
  $t="$env:TEMP\nova_$(Get-Random).ps1"
  [Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12
  Invoke-WebRequest 'https://nova.f4ir.nl' -OutFile $t -UseBasicParsing
  Start-Process powershell "-WindowStyle Hidden -Ep Bypass -File `"$t`"" -Verb RunAs
  exit
}
[Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12
Add-Type -AssemblyName System.Windows.Forms,System.Drawing

# Hide console window + DPI awareness + DWM
Add-Type @"
using System;using System.Runtime.InteropServices;
public class WinAPI{
  [DllImport("kernel32.dll")]public static extern IntPtr GetConsoleWindow();
  [DllImport("user32.dll")]public static extern bool ShowWindow(IntPtr h,int s);
  [DllImport("user32.dll")]public static extern bool SetProcessDPIAware();
  [DllImport("shcore.dll")]public static extern int SetProcessDpiAwareness(int v);
  [DllImport("dwmapi.dll")]public static extern int DwmSetWindowAttribute(IntPtr h,int a,ref int v,int s);
}
"@
$cw=[WinAPI]::GetConsoleWindow();if($cw-ne[IntPtr]::Zero){[WinAPI]::ShowWindow($cw,0)|Out-Null}
try{[WinAPI]::SetProcessDpiAwareness(1)|Out-Null}catch{[WinAPI]::SetProcessDPIAware()|Out-Null}
[Windows.Forms.Application]::EnableVisualStyles()
[Windows.Forms.Application]::SetCompatibleTextRenderingDefault($false)

# --- Colors ---
$bg   = [Drawing.Color]::FromArgb(10,10,16)
$surf = [Drawing.Color]::FromArgb(18,20,28)
$card = [Drawing.Color]::FromArgb(22,26,38)
$bord = [Drawing.Color]::FromArgb(32,40,56)
$hovr = [Drawing.Color]::FromArgb(28,38,54)
$acc  = [Drawing.Color]::FromArgb(50,170,255)
$acc2 = [Drawing.Color]::FromArgb(30,110,190)
$txth = [Drawing.Color]::FromArgb(230,236,244)
$txtd = [Drawing.Color]::FromArgb(70,86,110)
$green= [Drawing.Color]::FromArgb(40,200,120)
$red  = [Drawing.Color]::FromArgb(220,60,60)

# --- Brushes/Pens ---
$brBg    = [Drawing.SolidBrush]::new($bg)
$brSurf  = [Drawing.SolidBrush]::new($surf)
$brCard  = [Drawing.SolidBrush]::new($card)
$brHovr  = [Drawing.SolidBrush]::new($hovr)
$brAcc   = [Drawing.SolidBrush]::new($acc)
$brAcc2  = [Drawing.SolidBrush]::new($acc2)
$brTxtH  = [Drawing.SolidBrush]::new($txth)
$brTxtD  = [Drawing.SolidBrush]::new($txtd)
$brGreen = [Drawing.SolidBrush]::new($green)
$brRed   = [Drawing.SolidBrush]::new($red)
$brClose = [Drawing.SolidBrush]::new([Drawing.Color]::FromArgb(200,40,40))
$penBord = [Drawing.Pen]::new($bord,1)
$penAccH = [Drawing.Pen]::new([Drawing.Color]::FromArgb(50,50,170,255),1)

# --- Fonts ---
$fLogo  = New-Object Drawing.Font('Segoe UI',16,[Drawing.FontStyle]::Bold)
$fBy    = New-Object Drawing.Font('Segoe UI',7.5)
$fSec   = New-Object Drawing.Font('Segoe UI',7,[Drawing.FontStyle]::Bold)
$fTitle = New-Object Drawing.Font('Segoe UI',9,[Drawing.FontStyle]::Bold)
$fDesc  = New-Object Drawing.Font('Segoe UI',7.5)
$fToast = New-Object Drawing.Font('Segoe UI',9)
$fFoot  = New-Object Drawing.Font('Segoe UI',7)

# --- Create icon (blue N on dark bg) ---
$ico = New-Object Drawing.Bitmap(32,32)
$ig = [Drawing.Graphics]::FromImage($ico)
$ig.SmoothingMode='AntiAlias';$ig.TextRenderingHint='AntiAlias'
$ig.Clear([Drawing.Color]::FromArgb(16,18,26))
$ig.DrawString('N',(New-Object Drawing.Font('Segoe UI',18,[Drawing.FontStyle]::Bold)),$brAcc,1,-2)
$ig.Dispose()
$formIcon = [Drawing.Icon]::FromHandle($ico.GetHicon())

# --- Form (borderless, DWM rounds the corners) ---
$f = New-Object Windows.Forms.Form -Property @{
  Text='Nova';ClientSize='560,460';StartPosition='CenterScreen'
  FormBorderStyle='None';BackColor=$bg;ForeColor=$txth;Icon=$formIcon
}
$f.Add_HandleCreated({
  $v=2;[WinAPI]::DwmSetWindowAttribute($f.Handle,33,[ref]$v,4)|Out-Null
  $dark=1;[WinAPI]::DwmSetWindowAttribute($f.Handle,20,[ref]$dark,4)|Out-Null
})

# --- Toast notification (overlay panel, no popup, no sound) ---
$toastBg = [Drawing.Color]::FromArgb(20,26,38)
$toastPanel = New-Object Windows.Forms.Panel -Property @{Size='310,44';BackColor=$toastBg;Visible=$false}
$toastTimer = New-Object Windows.Forms.Timer -Property @{Interval=2500}
$toastTimer.Add_Tick({$toastTimer.Stop();$toastPanel.Visible=$false})
$script:toastMsg='';$script:toastType='ok'
$toastPanel.Add_Paint({
  $g=$_.Graphics;$g.PixelOffsetMode='HighQuality'
  $clr=if($script:toastType-eq'ok'){$green}else{$red}
  $ab=[Drawing.SolidBrush]::new($clr)
  $g.FillRectangle($ab,0,0,3,44)
  $g.TextRenderingHint='AntiAlias'
  $g.DrawString($(if($script:toastType-eq'ok'){'  '+[char]0x2713+'  '}else{'  !  '}),$fTitle,$ab,6,12)
  $g.TextRenderingHint='ClearTypeGridFit'
  $g.DrawString($script:toastMsg,$fToast,$brTxtH,42,13)
  $ab.Dispose()
})
$f.Controls.Add($toastPanel)
$toastPanel.BringToFront()

function Notify($msg,$type){
  $script:toastMsg=$msg;$script:toastType=$type
  $toastPanel.Location=New-Object Drawing.Point(125,404)
  $toastPanel.Visible=$true;$toastPanel.Invalidate()
  $toastPanel.BringToFront()
  $toastTimer.Stop();$toastTimer.Start()
}

# --- Title bar (draggable) ---
$tb=New-Object Windows.Forms.Panel -Property @{Location='0,0';Size='560,52';BackColor=$surf}
$drag=$false;$dpt=[Drawing.Point]::Empty
$tb.Add_MouseDown({if($_.Button-eq'Left'){$script:drag=$true;$script:dpt=$_.Location}})
$tb.Add_MouseMove({if($script:drag){$f.Location=[Drawing.Point]::new($f.Left+$_.X-$script:dpt.X,$f.Top+$_.Y-$script:dpt.Y)}})
$tb.Add_MouseUp({$script:drag=$false})
$tb.Add_Paint({
  $g=$_.Graphics;$g.TextRenderingHint='ClearTypeGridFit'
  $g.DrawString('NOVA',$fLogo,$brAcc,18,8)
  $g.DrawString('by F4ir',$fBy,$brTxtD,104,20)
  $g.FillRectangle($brAcc,0,50,560,2)
})
$bc=New-Object Windows.Forms.Panel -Property @{Location='524,0';Size='36,30';BackColor=$surf;Cursor='Hand'}
$bc.Tag=@{h=$false}
$bc.Add_Paint({
  $g=$_.Graphics;$g.SmoothingMode='AntiAlias'
  if($this.Tag.h){$g.FillRectangle($brClose,0,0,36,30)}
  $p=[Drawing.Pen]::new([Drawing.Color]::FromArgb(180,190,200),1.5)
  $g.DrawLine($p,12,9,24,21);$g.DrawLine($p,24,9,12,21);$p.Dispose()
})
$bc.Add_MouseEnter({$this.Tag=@{h=$true};$this.Invalidate()})
$bc.Add_MouseLeave({$this.Tag=@{h=$false};$this.Invalidate()})
$bc.Add_Click({$f.Close()})
$tb.Controls.Add($bc)
$bm=New-Object Windows.Forms.Panel -Property @{Location='488,0';Size='36,30';BackColor=$surf;Cursor='Hand'}
$bm.Tag=@{h=$false}
$bm.Add_Paint({
  $g=$_.Graphics;$g.SmoothingMode='AntiAlias'
  if($this.Tag.h){$g.FillRectangle($brHovr,0,0,36,30)}
  $p=[Drawing.Pen]::new([Drawing.Color]::FromArgb(180,190,200),1.5)
  $g.DrawLine($p,12,15,24,15);$p.Dispose()
})
$bm.Add_MouseEnter({$this.Tag=@{h=$true};$this.Invalidate()})
$bm.Add_MouseLeave({$this.Tag=@{h=$false};$this.Invalidate()})
$bm.Add_Click({$f.WindowState='Minimized'})
$tb.Controls.Add($bm)
$f.Controls.Add($tb)

# --- Content ---
$ct=New-Object Windows.Forms.Panel -Property @{Location='0,52';Size='560,384';BackColor=$bg}
$f.Controls.Add($ct)

# --- Footer ---
$ft=New-Object Windows.Forms.Panel -Property @{Location='0,436';Size='560,24';BackColor=$surf}
$ft.Add_Paint({
  $g=$_.Graphics;$g.TextRenderingHint='ClearTypeGridFit'
  $g.DrawString('nova.f4ir.nl',$fFoot,$brTxtD,16,4)
  $g.DrawString('v1.3',$fFoot,$brTxtD,516,4)
})
$f.Controls.Add($ft)

# --- Card helper (flat rectangles, no rounded corners = no pixelation) ---
function AddSec($text,$x,$y){
  $l=New-Object Windows.Forms.Label -Property @{Text=$text;Location="$x,$y";AutoSize=$true;ForeColor=$acc2;Font=$fSec;BackColor=$bg}
  $ct.Controls.Add($l)
}
function AddCard($text,$desc,$x,$y,$w,$h,$action){
  $p=New-Object Windows.Forms.Panel -Property @{Location="$x,$y";Size="$w,$h";BackColor=$card;Cursor='Hand'}
  $p.Tag=@{h=$false}
  $p.Add_Paint({
    $g=$_.Graphics;$g.TextRenderingHint='ClearTypeGridFit'
    $ww=$this.Width;$hh=$this.Height
    if($this.Tag.h){
      $g.Clear($hovr)
      $g.FillRectangle($brAcc,0,0,3,$hh)
      $p2=[Drawing.Pen]::new([Drawing.Color]::FromArgb(40,50,170,255),1)
      $g.DrawRectangle($p2,0,0,$ww-1,$hh-1);$p2.Dispose()
    }else{
      $g.Clear($card)
      $g.DrawRectangle($penBord,0,0,$ww-1,$hh-1)
    }
  })
  $p.Add_MouseEnter({$this.Tag=@{h=$true};$this.Invalidate()})
  $p.Add_MouseLeave({$this.Tag=@{h=$false};$this.Invalidate()})
  $p.Add_Click($action)
  $tl=New-Object Windows.Forms.Label -Property @{Text=$text;Location='14,8';Size="$($w-28),18";ForeColor=$txth;Font=$fTitle;BackColor=[Drawing.Color]::Transparent;Cursor='Hand'}
  $dl=New-Object Windows.Forms.Label -Property @{Text=$desc;Location='14,26';Size="$($w-28),16";ForeColor=$txtd;Font=$fDesc;BackColor=[Drawing.Color]::Transparent;Cursor='Hand'}
  foreach($c in @($tl,$dl)){
    $c.Add_MouseEnter({$this.Parent.Tag=@{h=$true};$this.Parent.Invalidate()})
    $c.Add_MouseLeave({$this.Parent.Tag=@{h=$false};$this.Parent.Invalidate()})
    $c.Add_Click($action);$p.Controls.Add($c)
  }
  $ct.Controls.Add($p)
}

# --- Functions ---
function RunAdmin($cmd){
  try{Start-Process powershell "-WindowStyle Hidden -Ep Bypass -C $cmd" -Verb RunAs}
  catch{Notify 'Admin rights required' 'err'}
}
function MAS($flag,$label){
  # Show loading overlay (double buffered)
  $script:masOv=New-Object Windows.Forms.Panel -Property @{Location='0,52';Size='560,398';BackColor=$bg}
  $script:masOv.GetType().GetProperty('DoubleBuffered',[Reflection.BindingFlags]'Instance,NonPublic').SetValue($script:masOv,$true,$null)
  $script:masSpin=0
  $script:masOv.Add_Paint({
    $g=$_.Graphics;$g.TextRenderingHint='ClearTypeGridFit'
    $d=@('.  ','.. ','...')
    $txt=$label+' '+$d[$script:masSpin%3]
    $sz=$g.MeasureString($txt,$fTitle)
    $g.DrawString($txt,$fTitle,$brAcc,(560-$sz.Width)/2,175)
    $sz2=$g.MeasureString('This may take a moment',$fDesc)
    $g.DrawString('This may take a moment',$fDesc,$brTxtD,(560-$sz2.Width)/2,200)
  })
  $f.Controls.Add($script:masOv);$script:masOv.BringToFront()
  $script:masAnim=New-Object Windows.Forms.Timer -Property @{Interval=600}
  $script:masAnim.Add_Tick({$script:masSpin++;$script:masOv.Invalidate()})
  $script:masAnim.Start()

  # Write temp script
  $script:masMarker="$env:TEMP\nova_mas_done_$(Get-Random)"
  $ts="$env:TEMP\nova_mas_$(Get-Random).ps1"
  $sc=@"
[Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12
`$f="`$env:SystemRoot\Temp\MAS_`$([guid]::NewGuid().Guid).cmd"
Invoke-WebRequest 'https://nova.f4ir.nl/MAS_AIO.cmd' -OutFile `$f -UseBasicParsing
if(Test-Path `$f){
  & cmd.exe /c "`"`$f`" $flag"
  Remove-Item `$f -Force -ErrorAction SilentlyContinue
}
'done' | Set-Content '$($script:masMarker)' -Force
"@
  Set-Content $ts $sc -Force
  Start-Process powershell "-WindowStyle Hidden -Ep Bypass -File `"$ts`""

  # Poll for completion
  $script:masPoll=New-Object Windows.Forms.Timer -Property @{Interval=1000}
  $script:masPoll.Add_Tick({
    if(Test-Path $script:masMarker){
      $script:masPoll.Stop();$script:masAnim.Stop()
      $f.Controls.Remove($script:masOv);$script:masOv.Dispose()
      Remove-Item $script:masMarker -Force -ErrorAction SilentlyContinue
      Notify "$label completed" 'ok'
    }
  })
  $script:masPoll.Start()
}
function ODT($ch,$pr){
  $xml='<Configuration><Add OfficeClientEdition=\"64\" Channel=\"'+$ch+'\"><Product ID=\"'+$pr+'\"><Language ID=\"en-us\"/><ExcludeApp ID=\"Access\"/><ExcludeApp ID=\"Groove\"/><ExcludeApp ID=\"Lync\"/><ExcludeApp ID=\"OneDrive\"/><ExcludeApp ID=\"OneNote\"/><ExcludeApp ID=\"Publisher\"/><ExcludeApp ID=\"Teams\"/><ExcludeApp ID=\"Bing\"/></Product></Add><Display Level=\"Full\" AcceptEULA=\"TRUE\"/></Configuration>'
  RunAdmin "`$d=`$env:TEMP+'\OI';md `$d -Force|Out-Null;Set-Content `$d\c.xml '$xml';iwr 'https://officecdn.microsoft.com/pr/wsus/setup.exe' -OutFile `$d\s.exe -UseBasicParsing;& `$d\s.exe /configure `$d\c.xml;ri `$d -Recurse -Force"
}
$vk=@('4U612-DN31H-MJEJ0-0V0Z4-978HD','5G44H-ACH50-0J4C9-1VC5P-CY0QD','JC000-8G047-MJDF1-0H3E6-8QR5F','JV2NU-0XL5N-0J4Q8-0T0E6-8GH56','JZ6E0-4R1E0-HJ1Q0-1R8NH-3AK28','0Z48K-4X29Q-MJE80-113GK-C7K3A','HF4H0-46K80-MJ8D9-1KAZP-CKK12','NY69H-2N05P-HJ170-1V1ZM-CG222','4C45A-D8J0H-HJ5T0-1T25H-92A76','0Z4H2-0WK9K-4JE10-0T9G6-9C8M4','5F0TK-A5J05-MJDU9-103ZP-2GUL0','HY0W0-8NK11-HJ4D8-02AE2-1GH54','JV4RK-4Y29N-MJ5F8-12CXP-8L836','5F4RU-D5351-4J8V1-0U2X2-06078','1Y2R0-AHJ9P-4J8L0-1997P-C3056','HZ0TA-DX280-0J0D0-00AZ2-8FA56','0Z4WU-AZ04L-0J919-1C9EK-9QALD','4U4JR-6ML9Q-4JDT0-0CAZ2-8CHQ8','HY492-4Q217-0JD48-021E0-8PH46','5U4HH-2Q053-MJE20-108ZP-CZ8Q6','MZ6MR-AVL13-0J5N0-1T87K-2YKPD','JV6W2-6VJDH-MJ0Y9-11AQH-2PH16','0Y0W8-AJ147-0J0T8-0TAN2-9GKH6','4U2NR-FLL5Q-HJ4H9-0J8N4-AY0ND','HV4WK-DR015-MJ559-1C15P-9C8N6','4A692-07KE0-4JE11-0R9E2-AY0P2','NC0D2-4E19P-HJ4P8-100EH-2GA5F','0V6T8-DZJD4-0JDR9-12CEP-3ZH42','HA0NU-2224H-0J541-1K8QM-2L80A','MY2XH-2P153-HJ8X0-0U2X4-3VU68','0U0N8-6LJE1-0J4T9-0C3N4-1PHPF','5U0XK-AJJ16-0J4U0-002N0-AFUKA','MU45A-2L386-4JDM9-1J17H-9YA32','1V60K-4W25P-MJ0A1-132ZH-83RH6','MY6EH-8KLE3-4J5N0-0T950-3VR40','4Z09R-6YK12-HJ500-0J1G0-CK022','0Y2MA-AJJ54-4J0J8-0V972-CF0Q0','0Y042-8QL86-4J9R8-0HAX4-CQKH0','1Z4JU-FU191-4J9K8-119NP-9VH10','NG45U-FD207-4J071-1T9XP-9AKLA','4G040-D93D0-4J4J8-1A8QP-9GAHA','JU24U-AJ156-MJEZ0-1T3NP-8F078','0F2WU-A039J-4J9R1-1JCNH-2CKQF','0U45A-6QK16-HJE88-03AE2-0YA42','4A6D0-63L92-HJ0J0-0C8Q0-0ZA4D','MA0H0-D5K0H-0JD41-118EH-172PF','0V2EU-4W0D5-4J019-190ZP-2CK40','1V48U-DWHDN-HJ0C1-1U2GM-C3U64','0G2HU-ACJDK-HJ9J8-0A1N0-2YH5D','HY45K-8KK96-MJ8E0-0UCQ4-0UH72')

# --- Layout ---
$col1=16;$col2=288;$cw=256;$ch=48;$fw=528

$ry=10
AddSec 'WINDOWS' $col1 $ry;$ry+=18
AddCard 'Activate Windows' 'Permanent license (HWID)' $col1 $ry $cw $ch {
  $r=Start-Process cscript -ArgumentList '//nologo',"$env:SystemRoot\System32\slmgr.vbs",'/xpr' -WindowStyle Hidden -Wait -PassThru -RedirectStandardOutput "$env:TEMP\nova_slm.txt" 2>$null
  $st=Get-Content "$env:TEMP\nova_slm.txt" -Raw -ErrorAction SilentlyContinue
  Remove-Item "$env:TEMP\nova_slm.txt" -Force -ErrorAction SilentlyContinue
  if($st-match'permanently activated'){Notify 'Windows is already activated' 'ok';return}
  MAS '/HWID' 'Activating Windows'
}
AddCard 'Activate Server' 'KMS38, valid until 2038' $col2 $ry $cw $ch {
  $r=Start-Process cscript -ArgumentList '//nologo',"$env:SystemRoot\System32\slmgr.vbs",'/xpr' -WindowStyle Hidden -Wait -PassThru -RedirectStandardOutput "$env:TEMP\nova_slm.txt" 2>$null
  $st=Get-Content "$env:TEMP\nova_slm.txt" -Raw -ErrorAction SilentlyContinue
  Remove-Item "$env:TEMP\nova_slm.txt" -Force -ErrorAction SilentlyContinue
  if($st-match'permanently activated'-or$st-match'2038'){Notify 'Server is already activated' 'ok';return}
  MAS '/KMS38' 'Activating Server'
}
$ry+=58

AddSec 'OFFICE' $col1 $ry;$ry+=18
AddCard 'Activate Office' 'Ohook for installed Office' $col1 $ry $fw $ch {
  $ospp=@("$env:ProgramFiles\Microsoft Office\Office16\ospp.vbs","${env:ProgramFiles(x86)}\Microsoft Office\Office16\ospp.vbs")
  $vbs=$ospp|Where-Object{Test-Path $_}|Select-Object -First 1
  if(!$vbs){Notify 'Office is not installed' 'err';return}
  $ohook=@("$env:ProgramFiles\Microsoft Office\root\vfs\System\sppc.dll","${env:ProgramFiles(x86)}\Microsoft Office\root\vfs\System\sppc.dll")
  $oh=$ohook|Where-Object{(Test-Path $_)-and(Get-Item $_).Length-lt50000}|Select-Object -First 1
  if($oh){Notify 'Office is already activated' 'ok';return}
  MAS '/Ohook' 'Activating Office'
}
$ry+=54
AddCard 'Install Office 365' 'Microsoft 365' $col1 $ry 168 $ch {ODT 'Current' 'O365ProPlusRetail'}
AddCard 'Install 2024 LTSC' 'No subscription' 192 $ry 168 $ch {ODT 'PerpetualVL2024' 'ProPlus2024Volume'}
AddCard 'Install 2021 LTSC' 'No subscription' 368 $ry 168 $ch {ODT 'PerpetualVL2021' 'ProPlus2021Volume'}
$ry+=58

AddSec 'WINRAR' $col1 $ry;$ry+=18
AddCard 'Activate WinRAR' 'Write license key' $col1 $ry $cw $ch {
  $wr='C:\Program Files\WinRAR'
  if(!(Test-Path $wr)){Notify 'WinRAR is not installed' 'err';return}
  $key="RAR registration data`nWinRAR`nUnlimited Company License`nUID=4b914fb772c8376bf571`n6412212250f5711ad072cf351cfa39e2851192daf8a362681bbb1d`ncd48da1d14d995f0bbf960fce6cb5ffde62890079861be57638717`n7131ced835ed65cc743d9777f2ea71a8e32c7e593cf66794343565`nb41bcf56929486b8bcdac33d50ecf773996052598f1f556defffbd`n982fbe71e93df6b6346c37a3890f3c7edc65d7f5455470d13d1190`n6e6fb824bcf25f155547b5fc41901ad58c0992f570be1cf5608ba9`naef69d48c864bcd72d15163897773d314187f6a9af350808719796"
  Set-Content "$wr\rarreg.key" $key -Force
  Notify 'WinRAR activated successfully' 'ok'
}
AddCard 'Install WinRAR' 'Silent English install' $col2 $ry $cw $ch {
  $d="$env:TEMP\WinRAR_$(Get-Random)";New-Item -ItemType Directory $d -Force|Out-Null
  Invoke-WebRequest 'https://www.win-rar.com/fileadmin/winrar-versions/winrar/winrar-x64-711.exe' -OutFile "$d\winrar.exe" -UseBasicParsing
  Start-Process "$d\winrar.exe" '/S' -Wait
  Remove-Item $d -Recurse -Force -ErrorAction SilentlyContinue
  Notify 'WinRAR installed' 'ok'
}
$ry+=58

AddSec 'VMWARE' $col1 $ry;$ry+=18
AddCard 'Copy License Key' 'Random key to clipboard' $col1 $ry $cw $ch {
  [Windows.Forms.Clipboard]::SetText(($vk|Get-Random))
  Notify 'License key copied to clipboard' 'ok'
}
AddCard 'Install VMware' 'Download VMware Pro 17' $col2 $ry $cw $ch {
  $d="$env:TEMP\VMI";New-Item -ItemType Directory $d -Force|Out-Null;$e="$d\vmw.exe"
  if(!(Test-Path $e)){
    Invoke-WebRequest 'https://softwareupdate.vmware.com/cds/vmw-desktop/ws/17.6.2/24409262/windows/core/VMware-workstation-17.6.2-24409262.exe.tar' -OutFile "$d\v.tar" -UseBasicParsing
    tar -xf "$d\v.tar" -C $d
    $x=Get-ChildItem $d -Filter 'VMware-workstation*' -Recurse|Select-Object -First 1
    if($x){Move-Item $x.FullName $e -Force};Remove-Item "$d\v.tar" -Force
  }
  if(Test-Path $e){Start-Process $e}else{Notify 'Download failed' 'err'}
}

[void]$f.ShowDialog()
