---
layout: page
title: "Sitemap"
permalink: /sitemap/
---
{% assign b = site.baseurl %}
There is also an [XML version]({{ b }}/sitemap.xml) for robots.

## Pages

* [Home]({{ b }}/)
* [Projects]({{ b }}/portfolio/)
* [Research]({{ b }}/research/)
* [About]({{ b }}/about/)
* [Travel]({{ b }}/travel/)
* [Resume (PDF)]({{ b }}{{ site.author.cv }})

## Projects
{% assign ps = site.portfolio | sort: "date" | reverse %}
{% for p in ps %}* [{{ site.data.demos[p.demo].name | default: p.title }}]({{ b }}{{ p.url }})
{% endfor %}

## Research
{% assign rs = site.research | sort: "date" | reverse %}
{% for p in rs %}* [{{ site.data.demos[p.demo].name | default: p.title }}]({{ b }}{{ p.url }})
{% endfor %}
