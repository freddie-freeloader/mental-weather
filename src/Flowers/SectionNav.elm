module Flowers.SectionNav exposing (bar, more, tab)

{-| Section navigation and the More menu.

Pansies passes tab roles. Rosemaries can pass page roles through `attrs`.
Do not put `class` in `attrs`; the button owns its classes.

@docs bar, tab, more

-}

import Html exposing (Html, button, div, nav, span, text)
import Html.Attributes exposing (attribute, class, id, type_)
import Html.Events exposing (onClick)


{-| The row of sections. Extra attributes carry the accessible role and name.
-}
bar : List (Html.Attribute msg) -> List (Html msg) -> Html msg
bar attrs children =
    nav (class "section-nav" :: attrs) children


{-| One section button. `short` is the narrow-screen label.
-}
tab :
    { label : String
    , short : Maybe String
    , current : Bool
    , attrs : List (Html.Attribute msg)
    }
    -> Html msg
tab config =
    button (type_ "button" :: class (tabClass config.current) :: config.attrs)
        [ span [ class "nav-full" ] [ text config.label ]
        , case config.short of
            Just short ->
                span [ class "nav-short", attribute "aria-hidden" "true" ] [ text short ]

            Nothing ->
                text ""
        ]


{-| The More control and its panel. The panel stays in the document so a closed menu can still hide it with CSS.
-}
more :
    { open : Bool
    , current : Bool
    , toggleId : String
    , panelId : String
    , onToggle : msg
    , items : List (Html msg)
    }
    -> Html msg
more config =
    div [ class "more-menu" ]
        [ button
            [ type_ "button"
            , class (moreClass config.current)
            , id config.toggleId
            , attribute "aria-expanded" (boolAttr config.open)
            , attribute "aria-controls" config.panelId
            , onClick config.onToggle
            ]
            [ text "More" ]
        , div [ class (panelClass config.open), id config.panelId ] config.items
        ]


tabClass : Bool -> String
tabClass current =
    if current then
        "nav-btn is-current"

    else
        "nav-btn"


moreClass : Bool -> String
moreClass current =
    if current then
        "nav-btn more-toggle is-current"

    else
        "nav-btn more-toggle"


panelClass : Bool -> String
panelClass open =
    if open then
        "more-panel is-open"

    else
        "more-panel"


boolAttr : Bool -> String
boolAttr flag =
    if flag then
        "true"

    else
        "false"
