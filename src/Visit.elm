module Visit exposing (Msg(..), effect, view)

import Html exposing (Html, article, button, div, figcaption, figure, h2, h3, h4, input, label, li, p, section, span, text, textarea, ul)
import Html.Attributes as Attr
import Html.Attributes exposing (attribute, class, for, id, placeholder, type_, value)
import Html.Events exposing (onClick, onInput)
import Intent
import Json.Encode as Encode
import PansyMark
import Svg exposing (circle, g, line, polyline, svg, title)
import Svg.Attributes as SvgA
import World


type Msg
    = FourWeeks
    | Since
    | SetSince String
    | Note String
    | Print


effect : String -> String -> Msg -> Maybe Encode.Value
effect mode since msg =
    case msg of
        FourWeeks ->
            Just (Intent.tag "visit" [ ( "mode", Encode.string "four-weeks" ), ( "since", Encode.string since ) ])

        Since ->
            Just (Intent.tag "visit" [ ( "mode", Encode.string "since" ), ( "since", Encode.string since ) ])

        SetSince next ->
            Just (Intent.tag "visit" [ ( "mode", Encode.string "since" ), ( "since", Encode.string next ) ])

        Note text ->
            Just (Intent.tag "visitNote" [ ( "text", Encode.string (String.left 4000 text) ) ])

        Print ->
            Just (Intent.tag "print" [])


view : String -> String -> String -> World.Visit -> String -> Html Msg
view mode since today visit note =
    section [ class "visit-page", attribute "data-testid" "visit-page" ]
        [ div [ class "visit-controls no-print" ]
            [ button [ type_ "button", class "btn", pressed (mode == "four-weeks"), onClick FourWeeks ] [ text "Last 4 weeks" ]
            , button [ type_ "button", class "btn", pressed (mode == "since"), onClick Since ] [ text "Since a date" ]
            , label [ class "visit-since", for "visit-since" ]
                [ text "Since"
                , input [ id "visit-since", type_ "date", value since, Attr.max today, onInput SetSince ] []
                ]
            , button [ type_ "button", class "btn btn-primary", onClick Print ] [ text "Print or save as PDF" ]
            ]
        , article [ class "visit-sheet" ]
            [ div [ class "visit-head" ]
                [ PansyMark.view
                , div []
                    [ p [ class "visit-kicker" ] [ text "Ophelia's Pansies" ]
                    , h2 [] [ text "For a visit" ]
                    ]
                ]
            , p [ class "visit-range" ] [ text visit.rangeLabel ]
            , p [ class "visit-quiet" ] [ text "Made on this device. Nothing is sent away." ]
            , if visit.dayCount == 0 then
                p [] [ text "There aren't any check-ins in this stretch yet." ]

              else
                div []
                    [ mood visit
                    , averages visit
                    , notable visit
                    , recurring visit
                    ]
            , section [ class "visit-block" ]
                [ h3 [] [ label [ for "visit-note" ] [ text "Things I want to bring up" ] ]
                , textarea
                    [ id "visit-note"
                    , class "visit-note-input"
                    , value note
                    , placeholder "Anything you might want to mention. This stays on this device."
                    , onInput Note
                    ]
                    []
                , div [ class "visit-note-print" ]
                    [ text
                        (if String.trim note == "" then
                            " "

                         else
                            note
                        )
                    ]
                ]
            ]
        ]


pressed : Bool -> Html.Attribute msg
pressed on =
    attribute "aria-pressed"
        (if on then
            "true"

         else
            "false"
        )


mood : World.Visit -> Html msg
mood visit =
    section [ class "visit-block" ]
        [ h3 [] [ text "Mood over time" ]
        , if visit.noMood then
            p [] [ text "No mood was written down in this stretch." ]

          else
            case visit.chart of
                Nothing ->
                    text ""

                Just chart ->
                    figure [ class "mood-chart-wrap", attribute "data-testid" "mood-chart" ]
                        [ svg [ SvgA.class "mood-chart", SvgA.viewBox "0 0 640 220", Attr.attribute "role" "img", Attr.attribute "aria-label" chart.label ]
                            (title [] [ Svg.text chart.label ]
                                :: List.map tickLine chart.ticks
                                ++ [ polyline [ SvgA.fill "none", SvgA.stroke "#1f4d38", SvgA.strokeWidth "2.5", SvgA.strokeLinejoin "round", SvgA.strokeLinecap "round", SvgA.points chart.line ] [] ]
                                ++ List.map dot chart.circles
                                ++ List.map xlabel chart.xlabels
                            )
                        , figcaption [ class "mood-caption" ] [ text chart.caption ]
                        ]
        ]


tickLine : { y : Float, text : String, strong : Bool } -> Svg.Svg msg
tickLine tick =
    g []
        [ line
            [ SvgA.x1 "36"
            , SvgA.x2 "624"
            , SvgA.y1 (String.fromFloat tick.y)
            , SvgA.y2 (String.fromFloat tick.y)
            , SvgA.stroke
                (if tick.strong then
                    "#8a7d6c"

                 else
                    "#e4d9cc"
                )
            , SvgA.strokeWidth
                (if tick.strong then
                    "1.25"

                 else
                    "1"
                )
            ]
            []
        , Svg.text_ [ SvgA.x "28", SvgA.y (String.fromFloat (tick.y + 4)), SvgA.textAnchor "end", SvgA.fill "#3e5146", SvgA.fontSize "12" ] [ Svg.text tick.text ]
        ]


dot : { x : Float, y : Float, morning : Bool } -> Svg.Svg msg
dot point =
    circle
        [ SvgA.cx (String.fromFloat point.x)
        , SvgA.cy (String.fromFloat point.y)
        , SvgA.r
            (if point.morning then
                "4"

             else
                "4.5"
            )
        , SvgA.fill
            (if point.morning then
                "#fffaf4"

             else
                "#1f4d38"
            )
        , SvgA.stroke "#1f4d38"
        , SvgA.strokeWidth "2"
        ]
        []


xlabel : { x : Float, text : String } -> Svg.Svg msg
xlabel point =
    Svg.text_ [ SvgA.x (String.fromFloat point.x), SvgA.y "212", SvgA.textAnchor "middle", SvgA.fill "#3e5146", SvgA.fontSize "12" ] [ Svg.text point.text ]


averages : World.Visit -> Html msg
averages visit =
    if List.isEmpty visit.groups then
        text ""

    else
        section [ class "visit-block" ]
            (h3 [] [ text "How each scale sat" ]
                :: List.map
                    (\group ->
                        div [ class "visit-group" ]
                            [ h4 [] [ text group.section ]
                            , ul [] (List.map (\line -> li [] [ text line ]) group.lines)
                            ]
                    )
                    visit.groups
            )


notable : World.Visit -> Html msg
notable visit =
    if not visit.showNotable then
        text ""

    else if visit.notableEmpty then
        section [ class "visit-block" ]
            [ h3 [] [ text "Lighter and heavier days" ]
            , p [] [ text "No day in this stretch sits far from the others." ]
            ]

    else
        section [ class "visit-block" ]
            [ h3 [] [ text "Lighter and heavier days" ]
            , dayList "Lighter days" visit.lighter
            , dayList "Heavier days" visit.heavier
            ]


dayList : String -> List { title : String, note : String } -> Html msg
dayList title days =
    if List.isEmpty days then
        text ""

    else
        div [ class "visit-group" ]
            [ h4 [] [ text title ]
            , ul [ class "visit-days" ]
                (List.map
                    (\day ->
                        li []
                            [ span [ class "visit-day-title" ] [ text day.title ]
                            , span [ class "visit-day-note" ] [ text day.note ]
                            ]
                    )
                    days
                )
            ]


recurring : World.Visit -> Html msg
recurring visit =
    section [ class "visit-block" ]
        [ h3 [] [ text "What comes up more than once" ]
        , if List.isEmpty visit.recurring then
            p [] [ text "Nothing repeats strongly in this stretch." ]

          else
            ul [] (List.map (\line -> li [] [ text line ]) visit.recurring)
        ]
