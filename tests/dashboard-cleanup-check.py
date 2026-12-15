"""Run through sky-preview-check.py --dashboard-only using isolated provider fixtures."""
import base64
from pathlib import Path

def check_dashboard(client, wait_for, origin, bootstrap):
    client.call('Page.addScriptToEvaluateOnNewDocument', {'source':bootstrap})
    client.call('Page.navigate', {'url':origin+'/index.html?dashboard-check'})
    wait_for(client,"typeof currentDashboardData !== 'undefined' && !!currentDashboardData?.weather && !currentDashboardData?.marinePending")
    assert client.evaluate('previewErrors.length===0'),client.evaluate('previewErrors')
    assert client.evaluate("document.getElementById('selectedBeachName').textContent===currentDashboardData.beach.name && beaches.length===173")
    client.evaluate("document.getElementById('beachesNavButton').click()")
    assert client.evaluate("""(() => {
        const [region, area, beach] = ['regionSelect', 'areaSelect', 'beachSelect'].map(id =>
            document.getElementById(id).parentElement.getBoundingClientRect());
        return Math.abs((area.top - region.bottom) - (beach.top - area.bottom)) < 1;
    })()""")
    client.evaluate("document.getElementById('dashboardNavButton').click()")
    client.evaluate('''window.cleanupFixture = currentDashboardData;
        cleanupFixture.weather.dailySolarEnergy={'2026-11-08':3.5};
        cleanupFixture.weather.hourly.shortwave_radiation_instant=cleanupFixture.weather.hourly.time.map(()=>200);
        cleanupFixture.weather.dailySunshineDurations={'2026-11-08':29520};
        cleanupFixture.airQuality={aqi:25,pm25:8,pm10:10,dust:2};
        cleanupFixture.airQualityFailed=false; cleanupFixture.airQualityPending=false;
        cleanupFixture.weather.weatherCode=45; cleanupFixture.weather.description='Fog';
        updateDashboard(cleanupFixture);''')
    assert client.evaluate("document.getElementById('dashboardSolarEnergy').textContent.startsWith('3.5 kWh/m²')")
    assert client.evaluate("document.getElementById('dashboardCoastalCondition').hidden")
    assert client.evaluate("document.getElementById('dashboardDaylight').textContent.includes('Daylight')")
    assert client.evaluate("!!document.getElementById('dashboardSunTransit') && !!document.getElementById('dashboardMoonTransit')")
    assert client.evaluate("!document.getElementById('refreshDetails').open && document.getElementById('dashboardRefreshTime').textContent.length===5")
    assert client.evaluate("!document.getElementById('liveSkyDetails').hidden && document.getElementById('alertsWidget').hidden")
    client.evaluate('''ipmaWarningsState.warnings=[{area:'LSB', level:'yellow', start:Date.now()-1000,end:Date.now()+3600000,hazard:'Vento',description:'Test warning details'}];
        renderIpmaWarnings(findBeach(appState.selectedBeachId)); document.getElementById('ipmaWarningBanner').click();''')
    assert client.evaluate("document.getElementById('ipmaWarningDialog').open && document.getElementById('ipmaWarningList').textContent.includes('Test warning details')")
    assert client.evaluate("""(() => {
        const dialog = document.getElementById('ipmaWarningDialog');
        const button = dialog.querySelector('header button');
        return button.getBoundingClientRect().bottom < dialog.querySelector('a').getBoundingClientRect().top;
    })()""")
    client.evaluate("document.querySelector('#ipmaWarningDialog header button').click()")
    assert client.evaluate("!document.getElementById('ipmaWarningDialog').open")
    client.evaluate("document.getElementById('ipmaWarningBanner').click()")
    for event_type in ['mousePressed', 'mouseReleased']:
        client.call('Input.dispatchMouseEvent', {'type':event_type,'x':2,'y':2,'button':'left','clickCount':1})
    assert client.evaluate("!document.getElementById('ipmaWarningDialog').open")
    client.evaluate("ipmaWarningsState.warnings=[]; renderIpmaWarnings(findBeach(appState.selectedBeachId))")
    assert client.evaluate("document.getElementById('alertsWidget').hidden")
    # Selected window determines dry collapse; missing probabilities must remain visible.
    client.evaluate('''const w=cleanupFixture.weather;
        for (const [field, values] of Object.entries(w.hourly)) if (field!=='time') w.hourly[field]=Array.from({length:72},(_,i)=>values[i%values.length]);
        w.hourly.time=Array.from({length:72},(_,i)=>new Date(Date.parse('2026-11-08T00:00Z')+i*3600000).toISOString().slice(0,16));
        w.hourly.is_day=w.hourly.time.map((_,i)=>i%24>=7 && i%24<18 ? 1:0);
        w.hourly.precipitation_probability=w.hourly.time.map(()=>0);
        w.hourly.rain=w.hourly.time.map(()=>0);w.hourly.showers=w.hourly.time.map(()=>0);
        dashboardChartStart=forecastCivilDay(forecastSampleTime(w.hourly.time[0],w.utcOffsetSeconds));
        const card=document.getElementById('rainChartPlot').closest('details'); delete card.dataset.window;
        renderDashboardCharts();''')
    assert client.evaluate("!document.getElementById('rainChartPlot').closest('details').open")
    client.evaluate("document.getElementById('rainChartPlot').closest('details').querySelector('summary').click();renderDashboardCharts()")
    assert client.evaluate("document.getElementById('rainChartPlot').closest('details').open")
    client.evaluate("cleanupFixture.weather.hourly.precipitation_probability.fill(null);delete document.getElementById('rainChartPlot').closest('details').dataset.window;delete document.getElementById('rainChartPlot').closest('details').dataset.manual;renderDashboardCharts()")
    assert client.evaluate("document.getElementById('rainChartPlot').closest('details').open")
    client.evaluate("document.getElementById('forecastChartDaysBottom').value='3';document.getElementById('forecastChartDaysBottom').dispatchEvent(new Event('change'))")
    assert client.evaluate("document.getElementById('forecastChartDays').value==='3'")
    assert client.evaluate("Array.from(getForecastChartConditions({utcOffsetSeconds:0,hourly:{time:['2026-11-08T00:00'],weather_code:[0],is_day:[0]}},Date.parse('2026-11-08'),Date.parse('2026-11-11')).values())[0].icon==='☀'")
    client.evaluate("appState.settings.fontSize='extra-large';applyTextSize()")
    assert client.evaluate("appState.settings.fontSize===18")
    assert client.evaluate("document.querySelectorAll('.forecast-night').length>0")
    assert client.evaluate("document.getElementById('forecastChartNow').textContent.startsWith(translate('chartNow'))")
    assert client.evaluate("(()=>{const a={instantMs:Date.parse('2026-11-08T10:00Z'),height:1,kind:'high'};return !formatTideEvent(a,'Europe/Lisbon',false).includes('Nov') && formatTideEvent(a,'Europe/Lisbon',true).includes('Nov')})()")
    check_pressure_panel(client)
    check_disclosures(client)
    check_air_temperature_layout(client)
    check_surf_readings(client)
    check_direction_heads(client)
    check_sky_settings(client, wait_for)
    check_planet_apparitions(client)
    check_mercury_retrograde(client)
    check_settings_refinements(client, wait_for)
    check_slider_drag(client)
    rows=[]
    for width in [320,375,390,1280]:
        client.call('Emulation.setDeviceMetricsOverride', {'width':width,'height':900,'deviceScaleFactor':1,'mobile':True})
        for size in [15,16,20,24]:
            client.evaluate(f"textSizeSlider.value='{size}';textSizeSlider.dispatchEvent(new Event('input'))")
            wait_for(client,f"appState.settings.fontSize==={size}")
            client.evaluate("textSizeSlider.dispatchEvent(new Event('change'))")
            client.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))")
            row=client.evaluate('''(()=>({width:innerWidth,content:document.documentElement.scrollWidth,
                controls:[...document.querySelectorAll('.forecast-chart-controls')].map(e=>({width:e.clientWidth,scroll:e.scrollWidth})),
                columns:getComputedStyle(document.querySelector('.environment-panels')).gridTemplateColumns.split(' ').length, conditions:document.getElementById('dashboardCurrentConditions').scrollWidth, offenders:[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>screen.width+2 && e.getBoundingClientRect().width>0).slice(0,12).map(e=>[e.id,e.tagName,e.getBoundingClientRect().right,getComputedStyle(e).fontSize])}))()''')
            rows.append((width,size,row))
            if row['content']>width:
                image=client.call('Page.captureScreenshot', {'format':'png','captureBeyondViewport':True})
                Path('/tmp/praias-overflow.png').write_bytes(base64.b64decode(image['data']))
            assert row['content']<=width,rows[-1]
            assert client.evaluate("""(()=>{const summary=document.querySelector('#pressureCard > summary');
                const bounds=summary.getBoundingClientRect();
                return [...summary.querySelectorAll('.environment-card-value, svg')].every(node=>{
                    const r=node.getBoundingClientRect();return r.width===0 || (r.right<=bounds.right+1 && r.bottom<=bounds.bottom+1);
                });})()"""), ('Pressure summary fits',width,size)
            assert client.evaluate("(()=>{const a=getComputedStyle(document.getElementById('dashboardDaylight')),b=getComputedStyle(document.getElementById('dashboardVisibility'));return a.fontSize===b.fontSize && a.fontFamily===b.fontFamily && a.fontWeight===b.fontWeight && a.lineHeight===b.lineHeight})()"), ('Daylight/visibility typography',width,size)
            check_row_heights(client)
            check_refresh_layout(client)
            if width==375 and size==16:
                check_cloud_layout_and_controls(client)
            if width==375 and size==24:
                assert client.evaluate("document.getElementById('cloudSunCard').dataset.sunshineFits==='false'")
                client.evaluate("document.getElementById('cloudSunCard').open=true")
                assert client.evaluate("getComputedStyle(document.getElementById('dashboardSunshine').parentElement).display!=='none' && getComputedStyle(document.querySelector('.cloud-summary-sun')).visibility==='hidden'")
                client.evaluate("document.getElementById('cloudSunCard').open=false")
            if width in [375,390] and size==16: assert row['columns']==2,rows[-1]
            if width==320 and size==15: assert row['columns']==2,rows[-1]
            if width in [320,375,390] and size==24: assert row['columns']==1,rows[-1]
            assert all(c['scroll']<=c['width']+1 for c in row['controls']),rows[-1]
            if width==375 and size in [16,24]:
                image=client.call('Page.captureScreenshot', {'format':'png','captureBeyondViewport':True})
                Path(f'/tmp/praias-panes-375-{size}.png').write_bytes(base64.b64decode(image['data']))
        if width==320:
            client.evaluate("textSizeSlider.value='16';textSizeSlider.dispatchEvent(new Event('input'))")
            assert client.evaluate("(()=>{const e=document.querySelector('[data-dashboard-pane=airQuality] > summary');return document.getElementById('dashboardAqi').getBoundingClientRect().right<=e.getBoundingClientRect().right+1})()"), 'AQI fits on SE'
            image=client.call('Page.captureScreenshot', {'format':'png','captureBeyondViewport':True})
            Path('/tmp/praias-dashboard-320.png').write_bytes(base64.b64decode(image['data']))
    assert client.evaluate('previewErrors.length===0'),client.evaluate('previewErrors')
    print('PASS: dashboard warning disclosure, cloud/sun, fog suppression, transits, dry/missing/manual rain behavior, synchronized controls, day icons, font migration, touch disclosures, integer slider display, lightweight dragging and 16 adaptive viewport/font layouts',flush=True)
    print(rows,flush=True)


def check_disclosures(client):
    client.evaluate("cleanupFixture.marine.swell={height:.8,period:9,direction:300};cleanupFixture.marine.windWaves={height:.3,period:4,direction:270};updateDashboard(cleanupFixture)")
    panes={
        'cloudSunCard':['cloudLow','cloudMid','cloudHigh','irradiance','sunshine','cloudUv'],
        '[data-dashboard-pane=airTemperature]':['feelsLike','humidity'],
        '[data-dashboard-pane=airQuality]':['pm25','pm10','dust'],
        'surfCard':['primarySwell','windWaves'],
        'tideCard':['previousTide','nextTide']
    }
    import json
    for name, fields in panes.items():
        selector=name if name.startswith('[') else '#'+name
        client.evaluate(f"window.testPane=document.querySelector({json.dumps(selector)});testPane.open=false;testPane.click()")
        assert client.evaluate('testPane.open'),name
        client.evaluate("testPane.querySelector(':scope > .pane-details').click()")
        assert client.evaluate('!testPane.open'),name
        closed_marker=client.evaluate("getComputedStyle(testPane.querySelector(':scope > summary'),'::after').transform")
        assert closed_marker!='none',name
        client.evaluate("testPane.querySelector(':scope > summary').click()")
        assert client.evaluate('testPane.open'),name
        assert client.evaluate("getComputedStyle(testPane.querySelector(':scope > summary'),'::after').transform")!=closed_marker,name
        client.evaluate("testPane.querySelector(':scope > summary').click()")
        assert client.evaluate('!testPane.open'),name
        for field in fields:
            set_reading_visibility(client, field, False)
        assert client.evaluate("testPane.dataset.expandable==='false' && !testPane.open"),name
        assert client.evaluate("getComputedStyle(testPane.querySelector(':scope > summary'),'::after').content==='none'"),name
        client.evaluate("testPane.querySelector(':scope > summary').click()")
        assert client.evaluate('!testPane.open'),name
        for field in fields:
            set_reading_visibility(client, field, True)
        assert client.evaluate("testPane.dataset.expandable==='true'"),name
    assert client.evaluate("!document.querySelector('.air-quality-details')")
    assert client.evaluate("document.querySelector('meta[name=apple-mobile-web-app-status-bar-style]').content==='black'")
    assert client.evaluate("!document.querySelector('meta[name=viewport]').content.includes('viewport-fit=cover')")
    client.evaluate("document.getElementById('cloudSunCard').open=true")
    assert client.evaluate("document.getElementById('liveSkyCloudLow').textContent!=='--'")
    client.evaluate("document.getElementById('cloudSunCard').open=false")


def set_reading_visibility(client, field, visible):
    placement = 'expanded' if visible else 'hidden'
    client.evaluate(f"""(() => {{
        const control = document.querySelector('[data-reading="{field}"]');
        if (control.type === 'checkbox') control.click();
        else {{
            control.value = '{placement}';
            control.dispatchEvent(new Event('change', {{bubbles:true}}));
        }}
    }})()""")


def check_air_temperature_layout(client):
    client.evaluate("""window.airCard=document.querySelector('[data-dashboard-pane="airTemperature"]');
        dashboardAirReading.textContent='24.7°C';dashboardAirRange.textContent='19.1°C–26.3°C';
        dashboardFeelsLike.textContent='25.8°C';dashboardHumidity.textContent='86%';
        airCard.style.width='115px';""")
    client.evaluate("airCard.open=false;syncReadingDisclosures();window.regularAirFont=parseFloat(getComputedStyle(dashboardAirReading).fontSize)")
    set_reading_visibility(client, 'airRange', True)
    assert client.evaluate("!airCard.open && airCard.querySelector('.environment-card-secondary').hidden")
    assert client.evaluate("parseFloat(getComputedStyle(dashboardAirReading).fontSize)>regularAirFont")
    client.evaluate("airCard.querySelector('summary').click()")
    assert client.evaluate("airCard.open && airCard.querySelector('.pane-details').contains(dashboardAirRange) && dashboardAirRange.getBoundingClientRect().height>0")
    assert client.evaluate("parseFloat(getComputedStyle(dashboardAirReading).fontSize)>regularAirFont")
    client.evaluate("""window.airSettings=document.getElementById('dashboard-reading-airTemperature').parentElement;
        const primary=airSettings.querySelector('.environment-primary-select');
        primary.value='feelsLike';primary.dispatchEvent(new Event('change',{bubbles:true}));""")
    assert client.evaluate("airCard.querySelector('.environment-card-primary').contains(dashboardFeelsLike)")
    assert client.evaluate("airCard.querySelector('.environment-card-secondary').contains(dashboardAirReading)")
    assert client.evaluate("appState.settings.environmentCardReadings.airTemperature.primary==='feelsLike'")
    client.evaluate("airSettings.querySelector('button').click();airCard.open=false;airCard.style.removeProperty('width');updateDashboard(cleanupFixture)")
    assert client.evaluate("airCard.querySelector('.environment-card-primary').contains(dashboardAirReading)")
    assert client.evaluate("airCard.querySelector('.environment-card-secondary').contains(dashboardAirRange)")


def check_slider_drag(client):
    client.call('Emulation.setDeviceMetricsOverride', {'width':1280,'height':900,'deviceScaleFactor':1,'mobile':False})
    client.evaluate("appState.settings.fontSize=16;applyTextSize()")
    client.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))")
    client.evaluate("""window.dragCalls={save:0,language:0,sky:0,render:0};
        window.dragOriginals={save:saveSettings,language:applyLanguage,sky:applyLiveSkySettings,render:renderCurrentDashboard};
        saveSettings=()=>{dragCalls.save++;};applyLanguage=()=>{dragCalls.language++;};
        applyLiveSkySettings=()=>{dragCalls.sky++;};renderCurrentDashboard=()=>{dragCalls.render++;};
        window.sliderStart=textSizeSlider.getBoundingClientRect().x;
        textSizeSlider.value='19.7';textSizeSlider.dispatchEvent(new Event('input'));
    """)
    client.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))")
    assert client.evaluate("document.getElementById('textSizeValue').textContent==='20px'")
    assert client.evaluate("Object.values(dragCalls).every(n=>n===0)")
    assert client.evaluate("Math.abs(sliderStart-textSizeSlider.getBoundingClientRect().x)<1")
    client.evaluate("textSizeSlider.dispatchEvent(new Event('change'))")
    assert client.evaluate("dragCalls.save===1 && dragCalls.render===1 && dragCalls.language===0 && dragCalls.sky===0")
    client.evaluate("saveSettings=dragOriginals.save;applyLanguage=dragOriginals.language;applyLiveSkySettings=dragOriginals.sky;renderCurrentDashboard=dragOriginals.render")


def check_row_heights(client):
    assert client.evaluate("""[...document.querySelectorAll('.environment-panels')].every(grid=>{
        const rows=new Map();
        for(const card of grid.children) {
            const r=card.getBoundingClientRect(); if(!r.height)continue;
            const key=Math.round(r.top);const old=rows.get(key);
            if(old!==undefined && Math.abs(old-r.height)>1)return false;
            rows.set(key,r.height);
        }
        return true;
    })"""), 'Tiles in the same row have different heights'


def check_cloud_layout_and_controls(client):
    assert client.evaluate("document.querySelector('#tideCard .environment-card-primary').getBoundingClientRect().height>0")
    assert client.evaluate("document.getElementById('dashboardSunshineSummary').textContent==='8.2 h'")
    assert client.evaluate("document.getElementById('cloudSunCard').dataset.sunshineFits==='true'")
    assert client.evaluate("Math.abs(document.querySelector('.cloud-summary-primary').getBoundingClientRect().top-document.querySelector('.cloud-summary-sun').getBoundingClientRect().top)<1")
    client.evaluate("document.getElementById('cloudSunCard').open=true;document.querySelector('[data-dashboard-pane=airQuality]').open=true")
    client.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))")
    assert client.evaluate("document.querySelector('.sun-detail-column').getBoundingClientRect().left>document.querySelector('.cloud-detail-column').getBoundingClientRect().right")
    assert client.evaluate("getComputedStyle(document.getElementById('dashboardSunshine').parentElement).display==='none'")
    assert client.evaluate("document.getElementById('solarClearArea').getAttribute('d').length > 100")
    assert client.evaluate("document.getElementById('solarForecastArea').getAttribute('d').length > 100")
    assert client.evaluate("document.getElementById('solarEnergyClearMax').textContent.endsWith('%')")
    assert client.evaluate("(()=>{const high=document.getElementById('liveSkyCloudHigh').parentElement.getBoundingClientRect(),source=document.getElementById('dashboardCloudSource').getBoundingClientRect();return source.top>=high.bottom && source.top-high.bottom<8})()"), 'Cloud source is separated from High cloud'
    check_row_heights(client)
    clip=client.evaluate("(()=>{const r=document.getElementById('cloudSunCard').getBoundingClientRect();return {x:r.x,y:r.y+scrollY,width:r.width,height:r.height,scale:1}})()")
    image=client.call('Page.captureScreenshot', {'format':'png','captureBeyondViewport':True,'clip':clip})
    Path('/tmp/praias-cloud-sun-expanded.png').write_bytes(base64.b64decode(image['data']))
    client.evaluate("document.getElementById('cloudSunCard').open=false;document.querySelector('[data-dashboard-pane=airQuality]').open=false")
    assert client.evaluate("[document.getElementById('dashboardRefreshTime'),document.querySelector('#refreshDetails > summary')].every(e=>getComputedStyle(e).color==='rgb(248, 251, 255)')")
    assert client.evaluate("getComputedStyle(document.getElementById('dashboardSkyControls')).backgroundColor==='rgba(0, 0, 0, 0)' && getComputedStyle(document.getElementById('dashboardSkyControls')).borderTopWidth==='0px'")


def check_surf_readings(client):
    # Check rendered rows, not just the disclosure's open attribute.
    for value, expected in [(0.8,'0.8 m'),(0,'0.0 m'),(None,'--')]:
        import json
        client.evaluate(f"cleanupFixture.marine.swell={{height:{json.dumps(value)},period:9,direction:300}};cleanupFixture.marine.windWaves={{height:{json.dumps(value)},period:4,direction:270}};updateDashboard(cleanupFixture);document.getElementById('surfCard').open=false")
        client.evaluate("document.querySelector('#surfCard > summary').click()")
        assert client.evaluate("document.getElementById('surfCard').open"),('Surf cannot open with selected components',value)
        client.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))")
        for name in ['Swell','WindWave']:
            assert client.evaluate(f"(()=>{{const r=document.getElementById('dashboard{name}Row');return !r.hidden && getComputedStyle(r).display!=='none' && r.getBoundingClientRect().height>0}})()"),('Selected component is not rendered',name,value)
            assert client.evaluate(f"document.getElementById('dashboard{name}Height').textContent==={json.dumps(expected)}")
        # Hide only the selected Settings field; the other component remains visible.
        set_reading_visibility(client, 'primarySwell', False)
        assert client.evaluate("getComputedStyle(document.getElementById('dashboardSwellRow')).display==='none' && getComputedStyle(document.getElementById('dashboardWindWaveRow')).display!=='none'")
        set_reading_visibility(client, 'primarySwell', True)
    client.evaluate("cleanupFixture.marine.swell=null;cleanupFixture.marine.windWaves=null;updateDashboard(cleanupFixture)")
    assert client.evaluate("document.getElementById('dashboardSwellHeight').textContent==='--' && document.getElementById('dashboardWindWaveHeight').textContent==='--'")
    assert client.evaluate("['Swell','WindWave'].every(n=>{const row=document.getElementById('dashboard'+n+'Row');const direction=document.getElementById('dashboard'+n+'Direction');return row.getBoundingClientRect().height>0 && !direction.hasAttribute('aria-label') && !direction.hasAttribute('title')})")
    print('PASS: selected Swell/Wind waves rendered for positive, zero and missing data; independent Settings and unavailable-direction cleanup',flush=True)
    client.evaluate("document.getElementById('surfCard').open=false;cleanupFixture.marine.swell={height:.8,period:9,direction:300};cleanupFixture.marine.windWaves={height:.3,period:4,direction:270};updateDashboard(cleanupFixture)")


def check_direction_heads(client):
    assert client.evaluate("[0,22.5,45,67.5,90,112.5,135,157.5,180,202.5,225,247.5,270,292.5,315,337.5].map(getCompassDirection).join(',')==='N,NNE,NE,ENE,E,ESE,SE,SSE,S,SSW,SW,WSW,W,WNW,NW,NNW'")
    for name in ['Wind','Surf','Swell','WindWave']:
        client.evaluate(f"updateDashboardDirection('dashboard{name}Direction',337.5)")
        assert client.evaluate(f"(()=>{{const n=document.getElementById('dashboard{name}Direction');return n.textContent==='NNW 338°' && n.querySelector('.environment-direction-head svg')!==null && n.firstElementChild.style.getPropertyValue('--bearing')==='337.5deg'}})()"),name
        client.evaluate(f"updateDashboardDirection('dashboard{name}Direction',-67.5)")
        assert client.evaluate(f"document.getElementById('dashboard{name}Direction').textContent==='WNW 293°'"),name
    client.evaluate("updateDashboardDirection('dashboardCurrentDirection',90)")
    assert client.evaluate("document.querySelector('#dashboardCurrentDirection .environment-flow-arrow').textContent==='↑'")
    client.evaluate("updateDashboard(cleanupFixture)")
    print('PASS: 16 compass points, numerical wind/wave bearings and shaft-free arrowheads',flush=True)


def check_refresh_layout(client):
    client.evaluate("document.getElementById('refreshDetails').open=false")
    before=client.evaluate("(()=>{const r=document.querySelector('#refreshDetails > summary').getBoundingClientRect();return {x:r.x,y:r.y}})()")
    client.evaluate("document.querySelector('#refreshDetails > summary').click()")
    after=client.evaluate("(()=>{const r=document.querySelector('#refreshDetails > summary').getBoundingClientRect();return {x:r.x,y:r.y}})()")
    assert abs(before['x']-after['x'])<1 and abs(before['y']-after['y'])<1, (before,after)
    assert client.evaluate("getComputedStyle(document.getElementById('refreshReport')).display==='block'")
    assert client.evaluate("parseFloat(getComputedStyle(document.getElementById('dashboardRefreshStatus')).fontSize)<parseFloat(getComputedStyle(document.getElementById('dashboardRefreshTime')).fontSize)")
    client.evaluate("ipmaWarningsState.warnings=[];ipmaWarningsState.failed=false;renderIpmaWarnings(findBeach(appState.selectedBeachId))")
    assert client.evaluate("document.getElementById('warningCheckStatus').textContent==='' && document.getElementById('alertsWidget').hidden")
    client.evaluate("document.getElementById('refreshDetails').open=false")

def check_pressure_panel(client):
    client.evaluate('''window.pressureSavedWeather=cleanupFixture.weather;
        const t=Date.parse('2026-11-08T12:00Z'), points=[1027,1029,1030,1028,1024,1019,1015,1014,1016];
        const values=Array.from({length:25},(_,i)=>i===24?points[8]:points[Math.floor(i/3)]+(points[Math.floor(i/3)+1]-points[Math.floor(i/3)])*(i%3)/3);
        cleanupFixture.weather={...cleanupFixture.weather,conditionTimeMs:t,utcOffsetSeconds:0,visibility:23700,
            hourly:{...cleanupFixture.weather.hourly,time:values.map((_,i)=>new Date(t+(i-12)*3600000).toISOString().slice(0,16)),pressure_msl:values}};
        appState.settings.hiddenDashboardReadings=[];appState.settings.pressureUnit='hPa';appState.settings.language='en';
        updateDashboard(cleanupFixture);''')
    assert client.evaluate("document.getElementById('dashboardPressure').textContent==='1024 hPa' && document.getElementById('dashboardPressureTrend').textContent==='↓↓'")
    assert client.evaluate("document.getElementById('dashboardVisibility').textContent==='24 km'")
    client.evaluate("document.querySelector('#pressureCard summary').click()")
    wait_expression="document.getElementById('pressureCard').open"
    assert client.evaluate(wait_expression)
    client.evaluate("document.querySelectorAll('.pressure-bar-row')[3].click()")
    assert client.evaluate("document.getElementById('pressureCard').open && document.querySelector('.pressure-tooltip:not([hidden])')?.textContent==='-4.0 hPa'")
    assert client.evaluate("document.querySelector('.pressure-bar-track > .pressure-tooltip:not([hidden])').style.getPropertyValue('--pressure-tooltip-x')==='25%'")
    client.evaluate("document.querySelectorAll('.pressure-bar-row')[0].dispatchEvent(new MouseEvent('mouseenter'))")
    assert client.evaluate("document.querySelector('.pressure-tooltip:not([hidden])')?.textContent==='+2.0 hPa'")
    assert client.evaluate("document.querySelector('.pressure-tooltip:not([hidden])').style.getPropertyValue('--pressure-tooltip-x')==='62.5%'")
    client.evaluate("document.body.click()")
    assert client.evaluate("!document.querySelector('.pressure-tooltip:not([hidden])')")
    # Keyboard focus can scroll the bar under a stationary mouse pointer and
    # trigger a different row's hover tooltip; park the pointer outside first.
    client.call('Input.dispatchMouseEvent', {'type':'mouseMoved','x':0,'y':0})
    client.evaluate("document.querySelectorAll('.pressure-bar-row')[3].focus()")
    assert client.evaluate("document.querySelector('.pressure-tooltip:not([hidden])')?.textContent==='-4.0 hPa'")
    client.evaluate("document.getElementById('pressureCard').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))")
    assert client.evaluate("!document.querySelector('.pressure-tooltip:not([hidden])')")
    for unit in ['hPa','mbar','mmHg','inHg','kPa']:
        for language in ['en','pt']:
            client.evaluate(f"appState.settings.pressureUnit='{unit}';appState.settings.language='{language}';updateDashboard(cleanupFixture)")
            assert client.evaluate("document.getElementById('pressureNeedle').getAttribute('transform')==='rotate(45 50 50)' && document.getElementById('dashboardPressureTrend').textContent==='↓↓'")
            assert client.evaluate("document.querySelectorAll('.pressure-bar-row').length===8 && document.querySelectorAll('.pressure-forecast').length===4")
    for width in [320,375,1280]:
        client.call('Emulation.setDeviceMetricsOverride', {'width':width,'height':1000,'deviceScaleFactor':1,'mobile':True})
        client.evaluate("document.getElementById('pressureCard').open=true;document.getElementById('pressureCard').scrollIntoView({block:'center'});new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))")
        assert client.evaluate("document.documentElement.scrollWidth<=innerWidth"), f'Pressure overflow at {width}'
        assert client.evaluate("(()=>{const card=document.getElementById('pressureCard').getBoundingClientRect();return [...document.querySelectorAll('#pressureCard button,#pressureCard strong')].every(e=>{const r=e.getBoundingClientRect();return r.width===0 || r.right<=card.right+1})})()"), f'Pressure internal overflow at {width}'
        clip=client.evaluate("(()=>{const r=document.getElementById('pressureCard').getBoundingClientRect();return {x:r.x+scrollX,y:r.y+scrollY,width:r.width,height:r.height,scale:1}})()")
        capture=client.call('Page.captureScreenshot', {'format':'png','captureBeyondViewport':True,'clip':clip})
        Path(f'/tmp/praias-pressure-{width}.png').write_bytes(base64.b64decode(capture['data']))
    client.evaluate("cleanupFixture.weather.hourly.pressure_msl[12]=null;updateDashboard(cleanupFixture)")
    assert client.evaluate("document.getElementById('dashboardPressure').textContent==='--' && document.getElementById('dashboardPressureTrend').textContent==='--'")
    client.evaluate("cleanupFixture.weather.hourly.pressure_msl[12]=1024;cleanupFixture.weather.hourly.pressure_msl[9]=1044;updateDashboard(cleanupFixture)")
    assert client.evaluate("document.querySelectorAll('.pressure-overflow').length>=1 && document.getElementById('dashboardPressureTrend').textContent==='↓↓↓'")
    client.evaluate("cleanupFixture.weather=pressureSavedWeather;appState.settings.pressureUnit='hPa';appState.settings.language='en';document.getElementById('pressureCard').open=false;updateDashboard(cleanupFixture);scrollTo(0,0)")
    print('PASS: pressure example, disclosure/bar interaction, Escape dismissal, units/locales, missing data, overflow and integer visibility')


def check_settings_refinements(client, wait_for):
    client.evaluate("showSettings()")
    assert client.evaluate("document.querySelector('#settingsPage > .settings-section').id==='languageSettings' && !document.querySelector('[data-i18n=skyMotionNote]')")
    for width in [320,375,390,1280]:
        client.call('Emulation.setDeviceMetricsOverride', {'width':width,'height':1000,'deviceScaleFactor':1,'mobile':True})
        assert client.evaluate("[...document.querySelectorAll('.sky-toggle-row')].every(row=>{const a=row.firstElementChild.getBoundingClientRect(),b=row.lastElementChild.getBoundingClientRect();return b.left>=a.right && Math.abs((a.top+a.bottom)/2-(b.top+b.bottom)/2)<1})"), ('Sky toggle wraps',width,client.evaluate("[...document.querySelectorAll('.sky-toggle-row')].map(row=>{const a=row.firstElementChild.getBoundingClientRect(),b=row.lastElementChild.getBoundingClientRect();return {text:row.textContent,ar:a.right,bl:b.left,ay:(a.top+a.bottom)/2,by:(b.top+b.bottom)/2}})"))
    client.evaluate("skySpeedSlider.value='2';skySpeedSlider.dispatchEvent(new Event('input'))")
    assert client.evaluate("appState.settings.skyAnimationSpeed===2 && skySpeedSlider.max==='2' && document.getElementById('skySpeedValue').value==='2'")
    client.evaluate("if(!liveSkyToggle.checked)liveSkyToggle.click();showDashboard();scrollTo(0,0)")
    for width in [1280,375]:
        client.call('Emulation.setDeviceMetricsOverride', {'width':width,'height':1000,'deviceScaleFactor':1,'mobile':True})
        client.evaluate("applyLiveSkySettings();new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))")
        wait_for(client,"(()=>{const animations=document.querySelector('#liveSkyScene .preview-sky').getAnimations({subtree:true}).filter(a=>a instanceof CSSAnimation && ['individualCloudDrift','mobileCloudDrift'].includes(a.animationName));return animations.length>0 && animations.every(a=>Math.abs(a.playbackRate-2*({high:.4,mid:1,low:2.4}[a.effect.target.closest('[data-tier]')?.dataset.tier]??1))<.001)})()")
    for percent in [0,45,100]:
        client.evaluate(f"skyOpacitySlider.value='{percent}';skyOpacitySlider.dispatchEvent(new Event('input'))")
        assert client.evaluate(f"(()=>{{const alpha=node=>{{const c=getComputedStyle(node).backgroundColor.match(/[\d.]+/g).map(Number);return c.length===4?c[3]:1}};return [...document.querySelectorAll('.dashboard-data-card,#cloudSunCard,.settings-section')].every(node=>Math.abs(alpha(node)-{percent}/100)<.01) && [...document.querySelectorAll('#dashboardDataCards,#dashboardDataCards > .environment-section,#dashboardForecastCharts')].every(node=>alpha(node)===0)}})()"), ('Panel opacity not applied consistently',percent)
    assert client.evaluate("appState.settings.skyGraphOpacity===85 && document.getElementById('skyGraphOpacityValue').value==='85%'")
    for percent in [0,85,100]:
        client.evaluate(f"document.getElementById('skyGraphOpacitySlider').value='{percent}';document.getElementById('skyGraphOpacitySlider').dispatchEvent(new Event('input'))")
        assert client.evaluate(f"(()=>{{const alpha=node=>{{const c=getComputedStyle(node).backgroundColor.match(/[\d.]+/g).map(Number);return c.length===4?c[3]:1}};return [...document.querySelectorAll('.forecast-chart-card')].every(node=>Math.abs(alpha(node)-{percent}/100)<.01) && [...document.querySelectorAll('.dashboard-data-card')].every(node=>alpha(node)===1)}})()"), ('Graph opacity not independent',percent)
    client.evaluate("document.getElementById('skyGraphOpacitySlider').value='85';document.getElementById('skyGraphOpacitySlider').dispatchEvent(new Event('input'))")
    assert client.evaluate("JSON.parse(localStorage.getItem('praiasDePortugalSettings')).skyGraphOpacity===85"), 'Graph opacity not persisted'
    client.evaluate("skyOpacitySlider.value='45';skyOpacitySlider.dispatchEvent(new Event('input'))")
    assert client.evaluate("(()=>{const icons=[...document.querySelectorAll('.forecast-weather-icon')];return icons.length>0 && icons.every(icon=>{const box=icon.getBBox();return box.y>=0 && box.y+box.height<30.5})})()"), 'Weather icons clip or crowd wind arrows'
    client.evaluate("document.querySelector('.forecast-chart-card').open=true;document.querySelector('.forecast-chart-card').scrollIntoView();new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))")
    graph_clip=client.evaluate("(()=>{const r=document.querySelector('.forecast-chart-card').getBoundingClientRect();return {x:r.x+scrollX,y:r.y+scrollY,width:r.width,height:r.height,scale:1}})()")
    graph_capture=client.call('Page.captureScreenshot', {'format':'png','captureBeyondViewport':True,'clip':graph_clip})
    Path('/tmp/praias-graph-opacity-375.png').write_bytes(base64.b64decode(graph_capture['data']))
    client.evaluate("showSettings();document.getElementById('liveSkySettings').scrollIntoView();new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))")
    clip=client.evaluate("(()=>{const r=document.getElementById('liveSkySettings').getBoundingClientRect();return {x:r.x+scrollX,y:r.y+scrollY,width:r.width,height:r.height,scale:1}})()")
    capture=client.call('Page.captureScreenshot', {'format':'png','captureBeyondViewport':True,'clip':clip})
    Path('/tmp/praias-settings-sky-375.png').write_bytes(base64.b64decode(capture['data']))
    client.evaluate("liveSkyToggle.click()")
    assert client.evaluate("""(() => {
        const sky=skyGradientStops('linear-gradient(180deg, #aab4bf 0%, #aab4bf 100%)');
        const tint=[27,39,71].map(channel=>channel/255);
        const transparent=skyHaloAppearance(sky,[.25,.5],tint,0);
        const translucent=skyHaloAppearance(sky,[.25,.5],tint,.5);
        const opaque=skyHaloAppearance(sky,[.25,.5],tint,1);
        const dark=skyGradientStops('linear-gradient(180deg, #020617 0%, #020617 100%)');
        const label=skyHaloAppearance(sky,[.5],tint,0,true);
        const nightLabel=skyHaloAppearance(dark,[.5],tint,0,true);
        return transparent.strength>translucent.strength && translucent.strength>opaque.strength &&
            opaque.strength===0 && !transparent.darkInk && label.darkInk && label.strength>0 &&
            !nightLabel.darkInk && nightLabel.strength===0;
    })()""")
    client.evaluate("skySpeedSlider.value='0.2';skySpeedSlider.dispatchEvent(new Event('input'));showDashboard();scrollTo(0,0)")
    print('PASS: Language first, compact sky toggles, no motion notice, speed 2 and shifted sky contrast')

def check_sky_settings(client, wait_for):
    client.evaluate("showSettings();appState.settings.hiddenDashboardReadings=[];saveSettings()")
    assert client.evaluate("""(() => {
        const sky = document.getElementById('liveSkySettings');
        const data = document.getElementById('dashboardReadingsSettings');
        const units = document.getElementById('unitSettings');
        return sky.nextElementSibling === data && units.nextElementSibling.id === 'startupSettings' &&
            !sky.open && !data.open && sky.querySelector('label:has(#liveSkyToggle)').textContent.trim() === 'Enable';
    })()""")
    client.evaluate("document.querySelector('#liveSkySettings > summary').click(); document.querySelector('#dashboardReadingsSettings > summary').click()")
    assert client.evaluate("document.getElementById('liveSkySettings').open && document.getElementById('dashboardReadingsSettings').open")
    assert client.evaluate("skySunToggle.checked && skyMoonToggle.checked && skyCloudsToggle.checked && skyAtmosphereToggle.checked && skyPlanetsToggle.checked && skyStarsToggle.checked && !skyConstellationsToggle.checked")
    assert client.evaluate("['sunRiseSet','moonRiseSet','solarMeridian','lunarMeridian'].every(id=>document.querySelector('#celestialReadingSettings input[data-reading='+id+']').checked)")
    assert client.evaluate("""(() => {
        let panel = document.getElementById('dashboardReadingsSettings');
        for (const [body, heading] of [['sun', 'Sun details'], ['moon', 'Moon details'], ['planet', 'Planet details']]) {
            panel = panel.nextElementSibling;
            if (!panel.matches('details.settings-disclosure') || panel.open ||
                panel.querySelector('summary').textContent.trim() !== heading ||
                !panel.querySelector('#' + body + 'PopoverReadings input')) return false;
            panel.querySelector('summary').click();
            if (!panel.open) return false;
            panel.querySelector('summary').click();
        }
        return true;
    })()""")
    client.evaluate("skyAtmosphereToggle.click();showDashboard();renderConditionsCelestial(currentDashboardData,{instantMs:Date.parse('2026-11-08T12:00Z')})")
    assert client.evaluate("document.querySelectorAll('#celestialStarLayer .bright-star-field circle').length>0 && document.body.style.getPropertyValue('--live-sky-gradient').includes('#10192d')")
    assert client.evaluate("""(() => {
        const stars = document.getElementById('celestialStarLayer');
        const clouds = document.getElementById('liveSkyScene');
        return getComputedStyle(stars).zIndex === getComputedStyle(clouds).zIndex &&
            stars.compareDocumentPosition(clouds) & Node.DOCUMENT_POSITION_FOLLOWING &&
            Number(getComputedStyle(document.getElementById('celestialGraphic')).zIndex) > Number(getComputedStyle(clouds).zIndex) &&
            skyStarVisibility({cloudCover:100}, true) === 0 &&
            skyStarVisibility({cloudCover:100}, false) === 1;
    })()""")
    client.evaluate("""window.celestialReadingsChecked = (fields, checked) => fields.every(field =>
        document.querySelector('#celestialReadingSettings input[data-reading=' + field + ']').checked === checked);
        window.sunReadings = ['sunPath', 'sunRiseSet', 'solarMeridian'];
        window.moonReadings = ['moonPath', 'moonRiseSet', 'lunarMeridian'];
        skySunToggle.click();""")
    assert client.evaluate("celestialReadingsChecked(sunReadings, false) && celestialReadingsChecked(moonReadings, true)")
    client.evaluate("skyMoonToggle.click();skyCloudsToggle.click()")
    assert client.evaluate("celestialReadingsChecked(moonReadings, false)")
    wait_for(client,"sunPopoverTrigger.hidden && moonPopoverTrigger.hidden")
    assert client.evaluate("getComputedStyle(document.querySelector('[data-dashboard-reading=sunPath]')).display==='none' && getComputedStyle(document.querySelector('[data-dashboard-reading=moonPath]')).display==='none' && getComputedStyle(document.querySelector('.preview-sky-clouds')).display==='none'")
    client.evaluate("liveSkyToggle.click()")
    assert client.evaluate("getComputedStyle(celestialGraphic).display==='none' && document.getElementById('celestialSky').clientHeight===100 && document.getElementById('temperaturePanel').getBoundingClientRect().height>0 && document.querySelector('[data-dashboard-reading=uvGauge]').getBoundingClientRect().height>0 && getComputedStyle(document.getElementById('dashboardRefresh')).display!=='none'")
    client.evaluate("liveSkyToggle.click();loadSettings();applyLiveSkySettings()")
    assert client.evaluate("!skySunToggle.checked && !skyMoonToggle.checked && !skyCloudsToggle.checked && !skyAtmosphereToggle.checked && skyStarsToggle.checked")
    assert client.evaluate("sunReadings.concat(moonReadings).every(field => appState.settings.hiddenDashboardReadings.includes(field))")
    client.evaluate("skySunToggle.click();skyMoonToggle.click();skyCloudsToggle.click();skyAtmosphereToggle.click()")
    assert client.evaluate("celestialReadingsChecked(sunReadings.concat(moonReadings), true)")
    assert client.evaluate("""(() => {
        const schedule = window.setTimeout;
        let resetDelay;
        window.setTimeout = (callback, delay, ...args) => {
            resetDelay = delay;
            return schedule(callback, delay, ...args);
        };
        try {
            liveSkyScrubber.value = '24';
            liveSkyScrubber.dispatchEvent(new Event('change'));
            return resetDelay === 30000;
        } finally {
            window.setTimeout = schedule;
        }
    })()""")
    wait_for(client,"!liveSkyPreviewTime.hidden && liveSkyController.getPreview()?.clock")
    assert client.evaluate("""(() => {
        const selected = liveSkyPreviewTime.dateTime;
        const preview = liveSkyController.getPreview();
        const context = environmentContext.create(preview.beach, currentDashboardData.weather, preview.clock.instantMs);
        const altitude = getCelestialState(context.celestialWeather, preview.clock, false).sun.position.altitude;
        publishApplicationEnvironment();
        return liveSkyPreviewTime.dateTime === selected &&
            liveSkyScrubber.previousElementSibling.id === 'conditionsWidget' &&
            liveSkyScrubber.nextElementSibling.id === 'cloudSunCard' &&
            Math.abs(Number(document.querySelector('#liveSkyScene .preview-sky').dataset.solarElevation) - altitude) < 1e-9;
    })()""")
    wait_for(client,"!sunPopoverTrigger.hidden")
    assert client.evaluate("""(() => {
        const schedule = window.setTimeout;
        const cancel = window.clearTimeout;
        const dateNow = Date.now;
        let now = dateNow();
        Date.now = () => now;
        const panel = document.getElementById('celestialPopover');
        const previewTimer = Symbol('preview timer');
        let reset;
        window.setTimeout = (callback, delay, ...args) => {
            if (delay !== 30000) return schedule(callback, delay, ...args);
            reset = callback;
            return previewTimer;
        };
        window.clearTimeout = id => {
            if (id === previewTimer) reset = undefined;
            else cancel(id);
        };
        try {
            const selected = liveSkyPreviewTime.dateTime;
            liveSkyScrubber.dispatchEvent(new Event('change'));
            if (!reset) return false;
            const originalReset = reset;
            sunPopoverTrigger.click();
            if (panel.hidden || reset || liveSkyPreviewTime.dateTime !== selected) return false;
            now += 31000;
            originalReset();
            if (panel.hidden || liveSkyPreviewTime.dateTime !== selected || reset) return false;
            window.dispatchEvent(new PageTransitionEvent('pagehide', {persisted:true}));
            window.dispatchEvent(new PageTransitionEvent('pageshow', {persisted:true}));
            if (panel.hidden || liveSkyPreviewTime.dateTime !== selected || reset) return false;
            panel.querySelector('.celestial-popover-close').click();
            if (!panel.hidden || !reset || liveSkyPreviewTime.dateTime !== selected) return false;
            now += 29999;
            liveSkyController.checkPreviewDeadline();
            if (liveSkyPreviewTime.dateTime !== selected) return false;
            now += 1;
            liveSkyController.checkPreviewDeadline();
            return !liveSkyController.getPreview() && liveSkyScrubber.value === '0';
        } finally {
            Date.now = dateNow;
            window.setTimeout = schedule;
            window.clearTimeout = cancel;
        }
    })()""")
    wait_for(client,"liveSkyPreviewTime.hidden && !liveSkyController.getPreview()")
    result=client.evaluate('''(()=>{
        const observer={latitude:39.17,longitude:-9.35}, time=Date.parse('2026-12-11T12:00Z');
        const original=appState.settings.planetPopoverReadings;
        appState.settings.planetPopoverReadings=PLANET_READINGS.map(([id])=>id);
        const rows={};
        for(const planet of SKY_PLANETS){
            const container=document.createElement('div');
            renderPlanetReadings(container,{...planet,altitude:30,azimuth:180,magnitude:1},time,observer,false);
            rows[planet.id]=container.textContent;
        }
        appState.settings.planetPopoverReadings=original;
        return rows;
    })()''')
    assert 'Next retrograde:' in result['Mercury'] and 'Next solar transit' in result['Mercury']
    assert 'Next solar transit' in result['Venus'] and 'Next retrograde:' not in result['Venus']
    assert 'Next opposition' in result['Mars'] and 'Next solar transit' not in result['Mars']
    assert 'Ring opening' in result['Saturn'] and 'Ring opening' not in result['Jupiter']
    client.evaluate("showSettings();document.querySelector('#planetPopoverReadings input[value=retrograde]').click();document.querySelector('#planetPopoverReadings input[value=transit]').click();loadSettings()")
    assert client.evaluate("!planetReadingFields().has('retrograde') && planetReadingFields().has('transit')")
    client.evaluate("document.querySelector('#planetPopoverReadings input[value=retrograde]').click();document.querySelector('#planetPopoverReadings input[value=transit]').click();showDashboard()")
    assert client.evaluate("previewErrors.length===0"),client.evaluate('previewErrors')
    print('PASS: sky master/gauges, independent Sun/Moon/cloud/atmosphere switches, daytime stars, saved choices and planetary field applicability',flush=True)


def check_planet_apparitions(client):
    result=client.evaluate("""(()=>{
        const saved={...appState.settings};
        appState.settings.planetPopoverReadings=['magnitude'];
        delete appState.settings.planetPopoverReadingsVersion;
        initializePlanetReadingSettings();
        const migrated=JSON.stringify(appState.settings.planetPopoverReadings)==='["magnitude","apparition"]';
        appState.settings.planetPopoverReadings=['magnitude'];
        initializePlanetReadingSettings();
        const deselection=!planetReadingFields().has('apparition');
        appState.settings.planetPopoverReadings=['apparition','elongation'];
        const observer={latitude:39.17,longitude:-9.35};
        const render=(body,time,pt=false)=>{
            const element=document.createElement('div');
            renderPlanetReadings(element,{id:body},time,observer,pt);
            return [...element.children].map(node=>node.textContent);
        };
        const now=Date.parse('2026-12-11T12:00Z');
        const mercury=render('Mercury',now),venus=render('Venus',now),mars=render('Mars',now);
        const eveningTime=Astronomy.SearchMaxElongation('Mercury',new Date(now)).time.date.getTime();
        const evening=render('Mercury',eveningTime);
        const conjunction=Astronomy.SearchRelativeLongitude('Mercury',0,new Date(now)).date.getTime();
        const near=render('Mercury',conjunction);
        const portuguese=render('Mercury',now,true);
        appState.settings.planetPopoverReadings=[];
        const disabled=render('Mercury',now).length===0;
        appState.settings=saved;saveSettings();
        return {migrated,deselection,mercury,venus,mars,evening,near,portuguese,disabled};
    })()""")
    assert result['migrated'] and result['deselection'] and result['disabled'],result
    assert result['mercury'][0]=='Morning apparition',result
    assert result['mercury'][1].startswith('Next greatest elongation — Evening apparition:'),result
    assert result['venus'][0] in ('Morning apparition', 'Evening apparition'),result
    assert result['evening'][0]=='Evening apparition',result
    assert result['near'][0]=='Near solar conjunction',result
    assert result['portuguese'][0]=='Aparição matutina',result
    assert result['mars']==[],result
    print('PASS: selected-time morning/evening apparition, event heading, conjunction, localization and one-time settings migration',flush=True)


def check_mercury_retrograde(client):
    result=client.evaluate("""(()=>{
        const initial=Date.parse('2026-12-11T12:00Z');
        const first=nextMercuryRetrogradeStart(initial);
        const cached=nextMercuryRetrogradeStart(initial+86400000)===first;
        const before=mercuryApparentMotion(first-3600000);
        const after=mercuryApparentMotion(first+3600000);
        const following=nextMercuryRetrogradeStart(first+86400000);
        const atBoundary=nextMercuryRetrogradeStart(first);
        const rewind=nextMercuryRetrogradeStart(initial);
        const saved=appState.settings.planetPopoverReadings;
        appState.settings.planetPopoverReadings=['retrograde'];
        const render=(body,time,pt=false)=>{
            const element=document.createElement('div');
            renderPlanetReadings(element,{id:body},time,{latitude:39.17,longitude:-9.35},pt);
            return {rows:[...element.children].map(node=>node.textContent),
                highlighted:[...element.querySelectorAll('.planet-retrograde')].map(node=>node.textContent),
                direct:[...element.querySelectorAll('.planet-direct')].map(node=>node.textContent)};
        };
        const current=render('Mercury',initial),retrograde=render('Mercury',first+86400000),portuguese=render('Mercury',initial,true),venus=render('Venus',initial);
        appState.settings.planetPopoverReadings=[];
        const disabled=render('Mercury',initial).rows.length===0;
        appState.settings.planetPopoverReadings=saved;
        return {first,cached,before,after,following,atBoundary,rewind,current,retrograde,portuguese,venus,disabled};
    })()""")
    # Independent calendar cross-check: Mercury stations retrograde 9 Feb 2027.
    # https://cafeastrology.com/events/mercury-turns-retrograde-in-pisces-2027/
    import datetime
    first=datetime.datetime.fromtimestamp(result['first']/1000,datetime.timezone.utc)
    following=datetime.datetime.fromtimestamp(result['following']/1000,datetime.timezone.utc)
    assert first.date()==datetime.date(2027,2,9),result
    assert following.date()==datetime.date(2027,6,10),result
    assert result['cached'] and result['before']>0 and result['after']<0,result
    assert abs(result['atBoundary']-result['following'])<60000 and abs(result['rewind']-result['first'])<60000,result
    assert result['current']=={'rows':['Apparent motion: Direct','Next retrograde: 9 Feb 2027'],
        'highlighted':['retrograde'],'direct':['Direct']},result
    assert result['retrograde']=={'rows':['Apparent motion: Retrograde','Next retrograde: 10 Jun 2027'],
        'highlighted':['Retrograde','retrograde'],'direct':[]},result
    assert result['portuguese']['rows'][0]=='Movimento aparente: Direto',result
    assert result['portuguese']['highlighted']==['retrógrado'],result
    assert result['portuguese']['direct']==['Direto'],result
    assert result['venus']['rows']==[] and result['disabled'],result
    print('PASS: Mercury next retrograde date, station sign change, active-retrograde/boundary handling, cache rewind, localization and existing toggle',flush=True)
